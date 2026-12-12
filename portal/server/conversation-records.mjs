import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
const DELIVERY_STATES = new Set(['observed', 'submitted', 'delivered', 'read', 'failed', 'uncertain', 'unavailable']);
const CHANNEL_LABELS = new Map([
    ['discord', 'Discord'], ['imessage', 'iMessage'], ['google_messages', 'Google Messages'],
    ['sms', 'SMS'], ['rcs', 'RCS'], ['whatsapp', 'WhatsApp'], ['signal', 'Signal']
]);
function required(value, name, max = 500) {
    if (typeof value !== 'string' || !value.trim() || value.length > max)
        throw new TypeError(`${name} is required`);
    return value.trim();
}
function timestamp(value, name) {
    const result = required(value, name, 40);
    if (!Number.isFinite(Date.parse(result)))
        throw new TypeError(`${name} must be an ISO timestamp`);
    return new Date(result).toISOString();
}
function optional(value, name, max = 100000) {
    if (value === null || value === undefined)
        return null;
    if (typeof value !== 'string' || value.length > max)
        throw new TypeError(`${name} is invalid`);
    return value;
}
function pageLimit(value, fallback, max = 100) {
    const result = value ?? fallback;
    if (!Number.isInteger(result) || result < 1 || result > max)
        throw new TypeError(`limit must be between 1 and ${max}`);
    return result;
}
function pageCursor(value) {
    if (value === null || value === undefined)
        return null;
    try {
        if (typeof value !== 'string' || value.length > 1000)
            throw new Error();
        const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
        if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded))
            throw new Error();
        return { at: timestamp(decoded.at, 'cursor.at'), id: required(decoded.id, 'cursor.id') };
    }
    catch {
        throw new TypeError('cursor is invalid');
    }
}
function encodeCursor(at, id) {
    return Buffer.from(JSON.stringify({ at, id })).toString('base64url');
}
function channelLabel(provider) {
    return CHANNEL_LABELS.get(provider.toLowerCase()) ?? provider;
}
export class ConversationRecords {
    constructor(dbPath = ':memory:') {
        this.dbPath = dbPath;
        this.prepareAttachments = this.prepareAttachments.bind(this);
        this.prepareMessage = this.prepareMessage.bind(this);
        this.applyMessage = this.applyMessage.bind(this);
        this.advanceCheckpoint = this.advanceCheckpoint.bind(this);
        this.recordGap = this.recordGap.bind(this);
        this.resolveGap = this.resolveGap.bind(this);
        this.listGaps = this.listGaps.bind(this);
        this.ingestMessage = this.ingestMessage.bind(this);
        this.ingestPage = this.ingestPage.bind(this);
        this.ingestDeletion = this.ingestDeletion.bind(this);
        this.listMessages = this.listMessages.bind(this);
        this.listConversations = this.listConversations.bind(this);
        this.listConversationMessages = this.listConversationMessages.bind(this);
        this.listAttachments = this.listAttachments.bind(this);
        this.claimProcessing = this.claimProcessing.bind(this);
        this.completeProcessing = this.completeProcessing.bind(this);
        this.createOutboundRequest = this.createOutboundRequest.bind(this);
        this.claimOutbound = this.claimOutbound.bind(this);
        this.finishOutbound = this.finishOutbound.bind(this);
        this.reconcileOutboundEcho = this.reconcileOutboundEcho.bind(this);
        this.db = new DatabaseSync(this.dbPath);
        this.db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS record_schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
        this.migration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 1').get();
        if (!this.migration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        CREATE TABLE record_conversations (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          source_account_id TEXT NOT NULL,
          source_thread_id TEXT NOT NULL,
          title TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (owner_id, provider, source_account_id, source_thread_id),
          UNIQUE (id, owner_id, provider, source_account_id, source_thread_id)
        );
        CREATE TABLE record_messages (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          source_account_id TEXT NOT NULL,
          source_thread_id TEXT NOT NULL,
          source_message_id TEXT NOT NULL,
          author_identity_id TEXT,
          direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound', 'system')),
          occurred_at TEXT NOT NULL,
          observed_at TEXT NOT NULL,
          content TEXT,
          content_type TEXT NOT NULL,
          delivery_state TEXT NOT NULL,
          reply_to_source_message_id TEXT,
          deleted_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (owner_id, provider, source_account_id, source_message_id),
          FOREIGN KEY (conversation_id, owner_id, provider, source_account_id, source_thread_id)
            REFERENCES record_conversations (id, owner_id, provider, source_account_id, source_thread_id)
        );
        CREATE TABLE record_message_revisions (
          id TEXT PRIMARY KEY,
          message_id TEXT NOT NULL REFERENCES record_messages(id),
          source_revision_id TEXT NOT NULL,
          content TEXT,
          observed_at TEXT NOT NULL,
          source_event_at TEXT,
          UNIQUE (message_id, source_revision_id)
        );
        CREATE TABLE record_ingestion_checkpoints (
          owner_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          source_account_id TEXT NOT NULL,
          checkpoint_scope TEXT NOT NULL,
          cursor TEXT NOT NULL,
          incomplete_history INTEGER NOT NULL CHECK (incomplete_history IN (0, 1)),
          updated_at TEXT NOT NULL,
          PRIMARY KEY (owner_id, provider, source_account_id, checkpoint_scope)
        );
        CREATE TABLE record_audit_events (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          event_key TEXT NOT NULL,
          event_type TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          observed_at TEXT NOT NULL,
          detail_json TEXT NOT NULL,
          UNIQUE (owner_id, event_key)
        );
        CREATE TABLE record_outbound_requests (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          request_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          selected_provider TEXT NOT NULL,
          selected_account_id TEXT NOT NULL,
          selected_thread_id TEXT NOT NULL,
          payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
          state TEXT NOT NULL CHECK (state IN ('queued', 'dispatching', 'uncertain', 'accepted', 'delivered', 'read', 'failed', 'cancelled')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          source_message_id TEXT,
          UNIQUE (owner_id, request_id),
          FOREIGN KEY (conversation_id, owner_id, selected_provider, selected_account_id, selected_thread_id)
            REFERENCES record_conversations (id, owner_id, provider, source_account_id, source_thread_id)
        );
        CREATE INDEX record_messages_conversation_time
          ON record_messages(owner_id, conversation_id, occurred_at, id);
        CREATE INDEX record_audit_owner_time
          ON record_audit_events(owner_id, observed_at, id);
      `);
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(1, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.outboxMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 2').get();
        if (!this.outboxMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS record_audit_event_owner
          ON record_audit_events(id, owner_id);
        CREATE TABLE record_processing_outbox (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          audit_event_id TEXT NOT NULL REFERENCES record_audit_events(id),
          state TEXT NOT NULL CHECK (state IN ('pending', 'claimed', 'completed')),
          claim_token TEXT,
          claimed_by TEXT,
          lease_expires_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT,
          UNIQUE (owner_id, audit_event_id),
          FOREIGN KEY (audit_event_id, owner_id) REFERENCES record_audit_events(id, owner_id)
        );
        CREATE INDEX record_processing_claims
          ON record_processing_outbox(owner_id, state, lease_expires_at, created_at);
      `);
                const migratedAt = new Date().toISOString();
                const addExisting = this.db.prepare(`INSERT INTO record_processing_outbox
        (id,owner_id,audit_event_id,state,created_at,updated_at) VALUES (?,?,?,?,?,?)`);
                for (const event of this.db.prepare('SELECT id,owner_id,observed_at FROM record_audit_events ORDER BY observed_at,id').all()) {
                    addExisting.run(randomUUID(), event.owner_id, event.id, 'pending', event.observed_at, migratedAt);
                }
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(2, migratedAt);
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.outboundMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 3').get();
        if (!this.outboundMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        ALTER TABLE record_outbound_requests ADD COLUMN claim_token TEXT;
        ALTER TABLE record_outbound_requests ADD COLUMN claimed_by TEXT;
        ALTER TABLE record_outbound_requests ADD COLUMN lease_expires_at TEXT;
        ALTER TABLE record_outbound_requests ADD COLUMN payload_json TEXT;
        CREATE UNIQUE INDEX record_outbound_source_evidence
          ON record_outbound_requests(owner_id,selected_provider,selected_account_id,source_message_id)
          WHERE source_message_id IS NOT NULL;
        CREATE INDEX record_outbound_dispatch_claims
          ON record_outbound_requests(owner_id,state,lease_expires_at,created_at);
      `);
                const migratedAt = new Date().toISOString();
                this.db.prepare(`UPDATE record_outbound_requests SET state='uncertain',updated_at=?
        WHERE state IN ('queued','dispatching') AND payload_json IS NULL`).run(migratedAt);
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(3, migratedAt);
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.attachmentMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 4').get();
        if (!this.attachmentMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        CREATE TABLE IF NOT EXISTS record_message_attachments (
          id TEXT PRIMARY KEY,
          message_id TEXT NOT NULL REFERENCES record_messages(id) ON DELETE CASCADE,
          source_attachment_id TEXT NOT NULL,
          filename TEXT,
          content_type TEXT,
          byte_size INTEGER CHECK (byte_size IS NULL OR byte_size >= 0),
          sha256 TEXT CHECK (sha256 IS NULL OR length(sha256) = 64),
          observed_at TEXT NOT NULL,
          UNIQUE (message_id, source_attachment_id)
        );
        CREATE INDEX IF NOT EXISTS record_attachments_message ON record_message_attachments(message_id,source_attachment_id);
      `);
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(4, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.gapMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 5').get();
        if (!this.gapMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        CREATE TABLE IF NOT EXISTS record_ingestion_gaps (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          source_account_id TEXT NOT NULL,
          checkpoint_scope TEXT NOT NULL,
          source_gap_id TEXT NOT NULL,
          reason TEXT NOT NULL,
          lower_cursor TEXT,
          upper_cursor TEXT,
          detected_at TEXT NOT NULL,
          resolved_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (owner_id, provider, source_account_id, checkpoint_scope, source_gap_id)
        );
        CREATE INDEX IF NOT EXISTS record_ingestion_open_gaps
          ON record_ingestion_gaps(owner_id,provider,source_account_id,checkpoint_scope,resolved_at,detected_at);
      `);
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(5, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.currentRevisionMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 6').get();
        if (!this.currentRevisionMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec('ALTER TABLE record_messages ADD COLUMN current_source_event_at TEXT;');
                this.db.prepare(`UPDATE record_messages AS message SET current_source_event_at=(
        SELECT revision.source_event_at FROM record_message_revisions AS revision
        WHERE revision.message_id=message.id
          AND revision.content IS message.content
          AND revision.source_event_at IS NOT NULL
        ORDER BY revision.source_event_at DESC,revision.observed_at DESC,revision.id DESC LIMIT 1
      )`).run();
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(6, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.outboundReadMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 7').get();
        if (!this.outboundReadMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        CREATE TABLE record_outbound_requests_next (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          request_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          selected_provider TEXT NOT NULL,
          selected_account_id TEXT NOT NULL,
          selected_thread_id TEXT NOT NULL,
          payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
          state TEXT NOT NULL CHECK (state IN ('queued', 'dispatching', 'uncertain', 'accepted', 'delivered', 'read', 'failed', 'cancelled')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          source_message_id TEXT,
          claim_token TEXT,
          claimed_by TEXT,
          lease_expires_at TEXT,
          payload_json TEXT,
          UNIQUE (owner_id, request_id),
          FOREIGN KEY (conversation_id, owner_id, selected_provider, selected_account_id, selected_thread_id)
            REFERENCES record_conversations (id, owner_id, provider, source_account_id, source_thread_id)
        );
        INSERT INTO record_outbound_requests_next
          (id,owner_id,request_id,conversation_id,selected_provider,selected_account_id,selected_thread_id,
            payload_sha256,state,created_at,updated_at,source_message_id,claim_token,claimed_by,lease_expires_at,payload_json)
          SELECT id,owner_id,request_id,conversation_id,selected_provider,selected_account_id,selected_thread_id,
            payload_sha256,state,created_at,updated_at,source_message_id,claim_token,claimed_by,lease_expires_at,payload_json
          FROM record_outbound_requests;
        DROP TABLE record_outbound_requests;
        ALTER TABLE record_outbound_requests_next RENAME TO record_outbound_requests;
        CREATE UNIQUE INDEX record_outbound_source_evidence
          ON record_outbound_requests(owner_id,selected_provider,selected_account_id,source_message_id)
          WHERE source_message_id IS NOT NULL;
        CREATE INDEX record_outbound_dispatch_claims
          ON record_outbound_requests(owner_id,state,lease_expires_at,created_at);
      `);
                if (this.db.prepare('PRAGMA foreign_key_check').all().length > 0)
                    throw new Error('outbound request migration violates foreign keys');
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(7, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.reconciliationMigration = this.db.prepare('SELECT version FROM record_schema_migrations WHERE version = 8').get();
        if (!this.reconciliationMigration) {
            this.db.exec('BEGIN IMMEDIATE');
            try {
                this.db.exec(`
        ALTER TABLE record_message_revisions ADD COLUMN evidence_sha256 TEXT
          CHECK (evidence_sha256 IS NULL OR length(evidence_sha256) = 64);
        CREATE TABLE record_message_deletions (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          source_account_id TEXT NOT NULL,
          source_thread_id TEXT NOT NULL,
          source_message_id TEXT NOT NULL,
          event_key TEXT NOT NULL,
          deleted_at TEXT NOT NULL,
          observed_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          UNIQUE (owner_id, event_key)
        );
        CREATE INDEX record_deletions_source
          ON record_message_deletions(owner_id,provider,source_account_id,source_message_id,source_thread_id,deleted_at);
      `);
                const addLegacyDeletion = this.db.prepare(`INSERT INTO record_message_deletions
        (id,owner_id,provider,source_account_id,source_thread_id,source_message_id,event_key,deleted_at,observed_at,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`);
                for (const event of this.db.prepare(`SELECT owner_id,event_key,observed_at,detail_json FROM record_audit_events
          WHERE event_type='message.deleted'`).all()) {
                    const detail = JSON.parse(event.detail_json);
                    const deletionId = randomUUID();
                    addLegacyDeletion.run(deletionId, event.owner_id, required(detail.provider, 'legacy deletion provider', 100), required(detail.sourceAccountId, 'legacy deletion sourceAccountId'), required(detail.sourceThreadId, 'legacy deletion sourceThreadId'), required(detail.sourceMessageId, 'legacy deletion sourceMessageId'), event.event_key, timestamp(detail.deletedAt, 'legacy deletion deletedAt'), timestamp(event.observed_at, 'legacy deletion observedAt'), event.observed_at);
                }
                this.db.prepare('INSERT INTO record_schema_migrations(version, applied_at) VALUES (?, ?)').run(8, new Date().toISOString());
                this.db.exec('COMMIT');
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                this.db.close();
                throw error;
            }
        }
        this.close = () => this.db.close();
    }
    prepareAttachments(input) {
        if (input === undefined)
            return null;
        if (!Array.isArray(input) || input.length > 100)
            throw new TypeError('attachments must be an array of at most 100 entries');
        const seen = new Set();
        return input.map((item, index) => {
            if (!item || typeof item !== 'object' || Array.isArray(item))
                throw new TypeError(`attachments[${index}] is invalid`);
            const sourceAttachmentId = required(item.sourceAttachmentId, `attachments[${index}].sourceAttachmentId`);
            if (seen.has(sourceAttachmentId))
                throw new TypeError('attachment source IDs must be unique within a message');
            seen.add(sourceAttachmentId);
            const byteSize = item.byteSize === null || item.byteSize === undefined ? null : item.byteSize;
            if (byteSize !== null && (!Number.isSafeInteger(byteSize) || byteSize < 0))
                throw new TypeError(`attachments[${index}].byteSize is invalid`);
            const sha256 = optional(item.sha256, `attachments[${index}].sha256`, 64)?.toLowerCase() ?? null;
            if (sha256 !== null && !/^[a-f0-9]{64}$/.test(sha256))
                throw new TypeError(`attachments[${index}].sha256 is invalid`);
            return { sourceAttachmentId, filename: optional(item.filename, `attachments[${index}].filename`, 1000),
                contentType: optional(item.contentType, `attachments[${index}].contentType`, 200), byteSize, sha256 };
        });
    }
    prepareMessage(input) {
        const ownerId = required(input.ownerId, 'ownerId', 200);
        const provider = required(input.provider, 'provider', 100);
        const sourceAccountId = required(input.sourceAccountId, 'sourceAccountId');
        const sourceThreadId = required(input.sourceThreadId, 'sourceThreadId');
        const sourceMessageId = required(input.sourceMessageId, 'sourceMessageId');
        const eventKey = required(input.eventKey, 'eventKey');
        const direction = required(input.direction, 'direction', 20);
        if (!['inbound', 'outbound', 'system'].includes(direction))
            throw new TypeError('direction is invalid');
        const deliveryState = required(input.deliveryState ?? 'observed', 'deliveryState', 30);
        if (!DELIVERY_STATES.has(deliveryState))
            throw new TypeError('deliveryState is invalid');
        const occurredAt = timestamp(input.occurredAt, 'occurredAt');
        const observedAt = timestamp(input.observedAt, 'observedAt');
        const content = optional(input.content, 'content');
        const contentType = required(input.contentType ?? 'text/plain', 'contentType', 100);
        const revisionId = optional(input.sourceRevisionId, 'sourceRevisionId', 500) ?? `observed:${observedAt}`;
        const sourceEventAt = input.sourceEventAt ? timestamp(input.sourceEventAt, 'sourceEventAt') : null;
        const attachments = this.prepareAttachments(input.attachments);
        const authorIdentityId = optional(input.authorIdentityId, 'authorIdentityId', 500);
        const replyToSourceMessageId = optional(input.replyToSourceMessageId, 'replyToSourceMessageId', 500);
        const evidenceSha256 = createHash('sha256').update(JSON.stringify({
            provider, sourceAccountId, sourceThreadId, sourceMessageId, revisionId, sourceEventAt, occurredAt,
            authorIdentityId, direction, content, contentType, deliveryState, replyToSourceMessageId,
            attachments: attachments === null ? null : [...attachments].sort((a, b) => a.sourceAttachmentId < b.sourceAttachmentId ? -1 : a.sourceAttachmentId > b.sourceAttachmentId ? 1 : 0)
        })).digest('hex');
        return { input, ownerId, provider, sourceAccountId, sourceThreadId, sourceMessageId, eventKey, direction,
            deliveryState, occurredAt, observedAt, content, contentType, revisionId, sourceEventAt, attachments,
            authorIdentityId, replyToSourceMessageId, evidenceSha256, now: new Date().toISOString() };
    }
    applyMessage(values) {
        const { input, ownerId, provider, sourceAccountId, sourceThreadId, sourceMessageId, eventKey, direction, deliveryState, occurredAt, observedAt, content, contentType, revisionId, sourceEventAt, attachments, authorIdentityId, replyToSourceMessageId, evidenceSha256, now } = values;
        let message = this.db.prepare(`SELECT * FROM record_messages
        WHERE owner_id=? AND provider=? AND source_account_id=? AND source_message_id=?`).get(ownerId, provider, sourceAccountId, sourceMessageId);
        if (message && message.source_thread_id !== sourceThreadId)
            throw new Error('Source message cannot move between conversations');
        const pendingDeletions = this.db.prepare(`SELECT source_thread_id,deleted_at FROM record_message_deletions
        WHERE owner_id=? AND provider=? AND source_account_id=? AND source_message_id=? ORDER BY deleted_at`)
            .all(ownerId, provider, sourceAccountId, sourceMessageId);
        if (pendingDeletions.some(item => item.source_thread_id !== sourceThreadId)) {
            throw new Error('Source deletion evidence conflicts with the message conversation');
        }
        const priorRevision = message ? this.db.prepare(`SELECT content,source_event_at,evidence_sha256 FROM record_message_revisions
        WHERE message_id=? AND source_revision_id=?`).get(message.id, revisionId) : null;
        if (priorRevision && (priorRevision.content !== content || priorRevision.source_event_at !== sourceEventAt ||
            (priorRevision.evidence_sha256 !== null && priorRevision.evidence_sha256 !== evidenceSha256))) {
            throw new Error('sourceRevisionId is already bound to different immutable evidence');
        }
        const priorEvent = this.db.prepare('SELECT entity_id,event_type,detail_json FROM record_audit_events WHERE owner_id=? AND event_key=?').get(ownerId, eventKey);
        if (priorEvent) {
            let detail;
            try {
                detail = JSON.parse(priorEvent.detail_json);
            }
            catch {
                detail = null;
            }
            if (!message || priorEvent.entity_id !== message.id || !['message.imported', 'message.observed'].includes(priorEvent.event_type) ||
                detail?.provider !== provider || detail?.sourceAccountId !== sourceAccountId || detail?.sourceThreadId !== sourceThreadId ||
                detail?.sourceMessageId !== sourceMessageId || detail?.revisionId !== revisionId || detail?.sourceEventAt !== sourceEventAt ||
                (detail.evidenceSha256 && detail.evidenceSha256 !== evidenceSha256)) {
                throw new Error('eventKey is already bound to another record or source event');
            }
            return { conversationId: message.conversation_id, messageId: message.id, inserted: false, applied: false };
        }
        let conversation;
        if (message) {
            conversation = { id: message.conversation_id };
        }
        else {
            conversation = this.db.prepare(`SELECT id FROM record_conversations
          WHERE owner_id=? AND provider=? AND source_account_id=? AND source_thread_id=?`).get(ownerId, provider, sourceAccountId, sourceThreadId);
            if (!conversation) {
                conversation = { id: randomUUID() };
                this.db.prepare(`INSERT INTO record_conversations
            (id,owner_id,provider,source_account_id,source_thread_id,title,created_at,updated_at)
            VALUES (?,?,?,?,?,?,?,?)`).run(conversation.id, ownerId, provider, sourceAccountId, sourceThreadId, optional(input.title, 'title', 500), now, now);
            }
        }
        let inserted = false;
        let promoted = false;
        if (!message) {
            message = { id: randomUUID() };
            this.db.prepare(`INSERT INTO record_messages
          (id,owner_id,conversation_id,provider,source_account_id,source_thread_id,source_message_id,author_identity_id,direction,occurred_at,observed_at,content,content_type,delivery_state,reply_to_source_message_id,deleted_at,created_at,updated_at,current_source_event_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(message.id, ownerId, conversation.id, provider, sourceAccountId, sourceThreadId, sourceMessageId, authorIdentityId, direction, occurredAt, observedAt, content, contentType, deliveryState, replyToSourceMessageId, pendingDeletions[0]?.deleted_at ?? null, now, now, sourceEventAt);
            inserted = true;
            promoted = true;
        }
        else {
            promoted = message.current_source_event_at !== null && sourceEventAt !== null && sourceEventAt > message.current_source_event_at;
            if (promoted) {
                this.db.prepare(`UPDATE record_messages SET author_identity_id=?,direction=?,observed_at=CASE WHEN observed_at<? THEN ? ELSE observed_at END,
            content=?,content_type=?,delivery_state=?,reply_to_source_message_id=?,updated_at=?,current_source_event_at=? WHERE id=?`)
                    .run(authorIdentityId, direction, observedAt, observedAt, content, contentType, deliveryState, replyToSourceMessageId, now, sourceEventAt, message.id);
            }
            else {
                this.db.prepare(`UPDATE record_messages SET observed_at=CASE WHEN observed_at<? THEN ? ELSE observed_at END,updated_at=? WHERE id=?`)
                    .run(observedAt, observedAt, now, message.id);
            }
        }
        this.db.prepare(`INSERT INTO record_message_revisions
        (id,message_id,source_revision_id,content,observed_at,source_event_at,evidence_sha256) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(message_id,source_revision_id) DO NOTHING`).run(randomUUID(), message.id, revisionId, content, observedAt, sourceEventAt, evidenceSha256);
        if (attachments !== null && promoted) {
            this.db.prepare('DELETE FROM record_message_attachments WHERE message_id=?').run(message.id);
            const addAttachment = this.db.prepare(`INSERT INTO record_message_attachments
          (id,message_id,source_attachment_id,filename,content_type,byte_size,sha256,observed_at) VALUES (?,?,?,?,?,?,?,?)`);
            for (const attachment of attachments)
                addAttachment.run(randomUUID(), message.id, attachment.sourceAttachmentId, attachment.filename, attachment.contentType, attachment.byteSize, attachment.sha256, observedAt);
        }
        const auditEventId = randomUUID();
        this.db.prepare(`INSERT INTO record_audit_events
        (id,owner_id,event_key,event_type,entity_type,entity_id,observed_at,detail_json) VALUES (?,?,?,?,?,?,?,?)`)
            .run(auditEventId, ownerId, eventKey, inserted ? 'message.imported' : 'message.observed', 'message', message.id, observedAt, JSON.stringify({ provider, sourceAccountId, sourceThreadId, sourceMessageId, revisionId, sourceEventAt, evidenceSha256, promoted }));
        this.db.prepare(`INSERT INTO record_processing_outbox
        (id,owner_id,audit_event_id,state,created_at,updated_at) VALUES (?,?,?,?,?,?)`)
            .run(randomUUID(), ownerId, auditEventId, 'pending', now, now);
        return { conversationId: conversation.id, messageId: message.id, inserted, applied: true };
    }
    advanceCheckpoint({ ownerId, provider, sourceAccountId }, checkpoint, observedAt) {
        if (!checkpoint || typeof checkpoint !== 'object')
            throw new TypeError('checkpoint is required');
        const checkpointScope = required(checkpoint.scope, 'checkpoint.scope');
        const checkpointCursor = required(checkpoint.cursor, 'checkpoint.cursor', 10000);
        const hasOpenGap = Boolean(this.db.prepare(`SELECT 1 FROM record_ingestion_gaps
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=? AND resolved_at IS NULL LIMIT 1`)
            .get(ownerId, provider, sourceAccountId, checkpointScope));
        this.db.prepare(`INSERT INTO record_ingestion_checkpoints
        (owner_id,provider,source_account_id,checkpoint_scope,cursor,incomplete_history,updated_at) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(owner_id,provider,source_account_id,checkpoint_scope) DO UPDATE SET
          cursor=excluded.cursor,incomplete_history=excluded.incomplete_history,updated_at=excluded.updated_at
          WHERE excluded.updated_at > record_ingestion_checkpoints.updated_at`)
            .run(ownerId, provider, sourceAccountId, checkpointScope, checkpointCursor, checkpoint.incompleteHistory === false && !hasOpenGap ? 0 : 1, observedAt);
    }
    recordGap(input) {
        const ownerId = required(input.ownerId, 'ownerId', 200);
        const provider = required(input.provider, 'provider', 100);
        const sourceAccountId = required(input.sourceAccountId, 'sourceAccountId');
        const checkpointScope = required(input.checkpointScope, 'checkpointScope');
        const sourceGapId = required(input.sourceGapId, 'sourceGapId');
        const eventKey = required(input.eventKey, 'eventKey', 1000);
        const reason = required(input.reason, 'reason', 500);
        const lowerCursor = optional(input.lowerCursor, 'lowerCursor', 10000);
        const upperCursor = optional(input.upperCursor, 'upperCursor', 10000);
        const detectedAt = timestamp(input.detectedAt, 'detectedAt');
        const observedAt = timestamp(input.observedAt, 'observedAt');
        if (observedAt < detectedAt)
            throw new TypeError('observedAt cannot precede detectedAt');
        const now = new Date().toISOString();
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const existing = this.db.prepare(`SELECT id,resolved_at,reason,lower_cursor,upper_cursor,detected_at FROM record_ingestion_gaps
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=? AND source_gap_id=?`)
                .get(ownerId, provider, sourceAccountId, checkpointScope, sourceGapId);
            const priorEvent = this.db.prepare('SELECT entity_id,event_type FROM record_audit_events WHERE owner_id=? AND event_key=?').get(ownerId, eventKey);
            if (priorEvent) {
                if (!existing || priorEvent.entity_id !== existing.id || priorEvent.event_type !== 'ingestion.gap_detected' ||
                    existing.reason !== reason || existing.lower_cursor !== lowerCursor || existing.upper_cursor !== upperCursor ||
                    existing.detected_at !== detectedAt) {
                    throw new Error('eventKey is already bound to another record or source event');
                }
                this.db.exec('COMMIT');
                return { id: existing.id, applied: false, resolvedAt: existing.resolved_at };
            }
            if (existing)
                throw new Error('sourceGapId is already bound to another event');
            const id = randomUUID();
            this.db.prepare(`INSERT INTO record_ingestion_gaps
        (id,owner_id,provider,source_account_id,checkpoint_scope,source_gap_id,reason,lower_cursor,upper_cursor,detected_at,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
                .run(id, ownerId, provider, sourceAccountId, checkpointScope, sourceGapId, reason, lowerCursor, upperCursor, detectedAt, now, now);
            const auditEventId = randomUUID();
            this.db.prepare(`INSERT INTO record_audit_events
        (id,owner_id,event_key,event_type,entity_type,entity_id,observed_at,detail_json) VALUES (?,?,?,?,?,?,?,?)`)
                .run(auditEventId, ownerId, eventKey, 'ingestion.gap_detected', 'ingestion_gap', id, observedAt, JSON.stringify({ provider, sourceAccountId, checkpointScope, sourceGapId, reason, lowerCursor, upperCursor, detectedAt }));
            this.db.prepare(`INSERT INTO record_processing_outbox
        (id,owner_id,audit_event_id,state,created_at,updated_at) VALUES (?,?,?,?,?,?)`)
                .run(randomUUID(), ownerId, auditEventId, 'pending', now, now);
            this.db.prepare(`UPDATE record_ingestion_checkpoints SET incomplete_history=1,
        updated_at=CASE WHEN updated_at<? THEN ? ELSE updated_at END
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=?`)
                .run(observedAt, observedAt, ownerId, provider, sourceAccountId, checkpointScope);
            this.db.exec('COMMIT');
            return { id, applied: true, resolvedAt: null };
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    resolveGap(input) {
        const ownerId = required(input.ownerId, 'ownerId', 200);
        const provider = required(input.provider, 'provider', 100);
        const sourceAccountId = required(input.sourceAccountId, 'sourceAccountId');
        const checkpointScope = required(input.checkpointScope, 'checkpointScope');
        const sourceGapId = required(input.sourceGapId, 'sourceGapId');
        const eventKey = required(input.eventKey, 'eventKey', 1000);
        const resolvedAt = timestamp(input.resolvedAt, 'resolvedAt');
        const observedAt = timestamp(input.observedAt, 'observedAt');
        if (observedAt < resolvedAt)
            throw new TypeError('observedAt cannot precede resolvedAt');
        const now = new Date().toISOString();
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const existing = this.db.prepare(`SELECT id,resolved_at,detected_at FROM record_ingestion_gaps
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=? AND source_gap_id=?`)
                .get(ownerId, provider, sourceAccountId, checkpointScope, sourceGapId);
            if (!existing)
                throw new Error('gap resolution does not match existing source evidence');
            if (resolvedAt < existing.detected_at)
                throw new TypeError('resolvedAt cannot precede detectedAt');
            const priorEvent = this.db.prepare('SELECT entity_id,event_type FROM record_audit_events WHERE owner_id=? AND event_key=?').get(ownerId, eventKey);
            if (priorEvent) {
                if (priorEvent.entity_id !== existing.id || priorEvent.event_type !== 'ingestion.gap_resolved' || existing.resolved_at !== resolvedAt) {
                    throw new Error('eventKey is already bound to another record or source event');
                }
                this.db.exec('COMMIT');
                return { id: existing.id, applied: false, resolvedAt: existing.resolved_at };
            }
            if (existing.resolved_at)
                throw new Error('source gap is already resolved by another event');
            this.db.prepare('UPDATE record_ingestion_gaps SET resolved_at=?,updated_at=? WHERE id=?').run(resolvedAt, now, existing.id);
            const auditEventId = randomUUID();
            this.db.prepare(`INSERT INTO record_audit_events
        (id,owner_id,event_key,event_type,entity_type,entity_id,observed_at,detail_json) VALUES (?,?,?,?,?,?,?,?)`)
                .run(auditEventId, ownerId, eventKey, 'ingestion.gap_resolved', 'ingestion_gap', existing.id, observedAt, JSON.stringify({ provider, sourceAccountId, checkpointScope, sourceGapId, resolvedAt }));
            this.db.prepare(`INSERT INTO record_processing_outbox
        (id,owner_id,audit_event_id,state,created_at,updated_at) VALUES (?,?,?,?,?,?)`)
                .run(randomUUID(), ownerId, auditEventId, 'pending', now, now);
            this.db.exec('COMMIT');
            return { id: existing.id, applied: true, resolvedAt };
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    listGaps(ownerId) {
        return this.db.prepare(`SELECT id,provider,source_account_id,checkpoint_scope,source_gap_id,reason,lower_cursor,upper_cursor,detected_at,resolved_at
      FROM record_ingestion_gaps WHERE owner_id=? ORDER BY detected_at,id`).all(required(ownerId, 'ownerId', 200));
    }
    ingestMessage(input) {
        const values = this.prepareMessage(input);
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const result = this.applyMessage(values);
            if (result.applied)
                this.advanceCheckpoint(values, input.checkpoint, values.observedAt);
            this.db.exec('COMMIT');
            return result;
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    ingestPage(inputs, checkpoint) {
        if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > 100)
            throw new TypeError('inputs must contain 1 to 100 messages');
        const values = inputs.map(this.prepareMessage);
        const route = values[0];
        if (values.some(item => item.ownerId !== route.ownerId || item.provider !== route.provider || item.sourceAccountId !== route.sourceAccountId)) {
            throw new TypeError('page messages must share owner, provider, and source account');
        }
        const checkpointAt = values.reduce((latest, item) => item.observedAt > latest ? item.observedAt : latest, values[0].observedAt);
        if (!checkpoint || typeof checkpoint !== 'object')
            throw new TypeError('checkpoint is required');
        const checkpointScope = required(checkpoint.scope, 'checkpoint.scope');
        required(checkpoint.cursor, 'checkpoint.cursor', 10000);
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const results = values.map(this.applyMessage);
            const checkpointState = this.db.prepare(`SELECT incomplete_history FROM record_ingestion_checkpoints
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=?`)
                .get(route.ownerId, route.provider, route.sourceAccountId, checkpointScope);
            const hasOpenGap = Boolean(this.db.prepare(`SELECT 1 FROM record_ingestion_gaps
        WHERE owner_id=? AND provider=? AND source_account_id=? AND checkpoint_scope=? AND resolved_at IS NULL LIMIT 1`)
                .get(route.ownerId, route.provider, route.sourceAccountId, checkpointScope));
            const confirmsCompletion = checkpoint.incompleteHistory === false && checkpointState?.incomplete_history === 1 && !hasOpenGap;
            if (results.some(result => result.applied) || hasOpenGap || confirmsCompletion) {
                this.advanceCheckpoint(route, checkpoint, checkpointAt);
            }
            this.db.exec('COMMIT');
            return { results, appliedCount: results.filter(result => result.applied).length };
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    ingestDeletion(input) {
        const ownerId = required(input.ownerId, 'ownerId', 200);
        const provider = required(input.provider, 'provider', 100);
        const sourceAccountId = required(input.sourceAccountId, 'sourceAccountId');
        const sourceThreadId = required(input.sourceThreadId, 'sourceThreadId');
        const sourceMessageId = required(input.sourceMessageId, 'sourceMessageId');
        const eventKey = required(input.eventKey, 'eventKey');
        const deletedAt = timestamp(input.deletedAt, 'deletedAt');
        const observedAt = timestamp(input.observedAt, 'observedAt');
        const now = new Date().toISOString();
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const message = this.db.prepare(`SELECT id,conversation_id,source_thread_id,deleted_at FROM record_messages
        WHERE owner_id=? AND provider=? AND source_account_id=? AND source_message_id=?`)
                .get(ownerId, provider, sourceAccountId, sourceMessageId);
            if (message && message.source_thread_id !== sourceThreadId)
                throw new Error('Source deletion cannot move a message between conversations');
            const existing = this.db.prepare(`SELECT id,provider,source_account_id,source_thread_id,source_message_id,deleted_at
        FROM record_message_deletions WHERE owner_id=? AND event_key=?`).get(ownerId, eventKey);
            const priorEvent = this.db.prepare('SELECT entity_id,entity_type,event_type FROM record_audit_events WHERE owner_id=? AND event_key=?').get(ownerId, eventKey);
            if (existing || priorEvent) {
                const bindingMatches = priorEvent?.entity_type === 'message_deletion' ? priorEvent.entity_id === existing?.id :
                    priorEvent?.entity_type === 'message' && message && priorEvent.entity_id === message.id;
                if (!existing || !priorEvent || !bindingMatches || priorEvent.event_type !== 'message.deleted' ||
                    existing.provider !== provider || existing.source_account_id !== sourceAccountId ||
                    existing.source_thread_id !== sourceThreadId || existing.source_message_id !== sourceMessageId || existing.deleted_at !== deletedAt) {
                    throw new Error('eventKey is already bound to another record or source event');
                }
                this.db.exec('COMMIT');
                return { conversationId: message?.conversation_id ?? null, messageId: message?.id ?? null,
                    applied: false, deletedAt: message?.deleted_at ?? existing.deleted_at };
            }
            const deletionId = randomUUID();
            this.db.prepare(`INSERT INTO record_message_deletions
        (id,owner_id,provider,source_account_id,source_thread_id,source_message_id,event_key,deleted_at,observed_at,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(deletionId, ownerId, provider, sourceAccountId, sourceThreadId, sourceMessageId, eventKey, deletedAt, observedAt, now);
            if (message) {
                this.db.prepare(`UPDATE record_messages SET deleted_at=CASE
            WHEN deleted_at IS NULL OR deleted_at>? THEN ? ELSE deleted_at END,
            observed_at=CASE WHEN observed_at<? THEN ? ELSE observed_at END,updated_at=? WHERE id=?`)
                    .run(deletedAt, deletedAt, observedAt, observedAt, now, message.id);
            }
            const auditEventId = randomUUID();
            this.db.prepare(`INSERT INTO record_audit_events
        (id,owner_id,event_key,event_type,entity_type,entity_id,observed_at,detail_json) VALUES (?,?,?,?,?,?,?,?)`)
                .run(auditEventId, ownerId, eventKey, 'message.deleted', 'message_deletion', deletionId, observedAt, JSON.stringify({ provider, sourceAccountId, sourceThreadId, sourceMessageId, deletedAt }));
            this.db.prepare(`INSERT INTO record_processing_outbox
        (id,owner_id,audit_event_id,state,created_at,updated_at) VALUES (?,?,?,?,?,?)`)
                .run(randomUUID(), ownerId, auditEventId, 'pending', now, now);
            this.advanceCheckpoint({ ownerId, provider, sourceAccountId }, input.checkpoint, observedAt);
            this.db.exec('COMMIT');
            return { conversationId: message?.conversation_id ?? null, messageId: message?.id ?? null, applied: true, deletedAt };
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    listMessages(ownerId, conversationId) {
        return this.db.prepare(`SELECT id,provider,source_account_id,source_thread_id,source_message_id,author_identity_id,direction,occurred_at,observed_at,content,content_type,delivery_state,reply_to_source_message_id,deleted_at
      FROM record_messages WHERE owner_id=? AND conversation_id=? ORDER BY occurred_at,id`).all(required(ownerId, 'ownerId', 200), required(conversationId, 'conversationId'));
    }
    listConversations({ ownerId, limit = 50, cursor = null }) {
        const owner = required(ownerId, 'ownerId', 200);
        const boundedLimit = pageLimit(limit, 50);
        const boundary = pageCursor(cursor);
        const rows = this.db.prepare(`WITH summaries AS (
        SELECT c.id,c.provider,c.source_account_id,c.source_thread_id,c.title,c.created_at,c.updated_at,
          COALESCE(MAX(m.occurred_at),c.created_at) AS latest_occurred_at,
          COALESCE(MAX(m.observed_at),c.updated_at) AS last_saved_at,
          COUNT(m.id) AS message_count,
          SUM(CASE WHEN m.id IS NOT NULL AND m.deleted_at IS NULL THEN 1 ELSE 0 END) AS current_message_count
        FROM record_conversations c
        LEFT JOIN record_messages m ON m.owner_id=c.owner_id AND m.conversation_id=c.id
        WHERE c.owner_id=? GROUP BY c.id
      )
      SELECT s.*,
        (SELECT substr(m.content,1,280) FROM record_messages m
          WHERE m.owner_id=? AND m.conversation_id=s.id
          ORDER BY m.occurred_at DESC,m.id DESC LIMIT 1) AS latest_content,
        (SELECT m.direction FROM record_messages m
          WHERE m.owner_id=? AND m.conversation_id=s.id
          ORDER BY m.occurred_at DESC,m.id DESC LIMIT 1) AS latest_direction,
        EXISTS(SELECT 1 FROM record_outbound_requests o
          WHERE o.owner_id=? AND o.conversation_id=s.id AND o.state='uncertain') AS has_uncertain_send
      FROM summaries s
      WHERE (? IS NULL OR s.latest_occurred_at<? OR (s.latest_occurred_at=? AND s.id<?))
      ORDER BY s.latest_occurred_at DESC,s.id DESC LIMIT ?`)
            .all(owner, owner, owner, owner, boundary?.at ?? null, boundary?.at ?? null, boundary?.at ?? null, boundary?.id ?? null, boundedLimit + 1);
        const hasMore = rows.length > boundedLimit;
        const page = rows.slice(0, boundedLimit).map(row => ({
            id: row.id,
            label: row.title?.trim() || `${channelLabel(row.provider)} conversation`,
            source: { channel: row.provider, channelLabel: channelLabel(row.provider), accountId: row.source_account_id, threadId: row.source_thread_id },
            latestOccurredAt: row.latest_occurred_at,
            lastSavedAt: row.last_saved_at,
            latestMessage: row.latest_direction ? { direction: row.latest_direction, preview: row.latest_content } : null,
            messageCount: row.message_count,
            currentMessageCount: row.current_message_count,
            hasUncertainSend: Boolean(row.has_uncertain_send)
        }));
        const last = page.at(-1);
        return { conversations: page, nextCursor: hasMore && last ? encodeCursor(last.latestOccurredAt, last.id) : null };
    }
    listConversationMessages({ ownerId, conversationId, limit = 100, cursor = null }) {
        const owner = required(ownerId, 'ownerId', 200);
        const conversation = required(conversationId, 'conversationId');
        const boundedLimit = pageLimit(limit, 100);
        const boundary = pageCursor(cursor);
        const rows = this.db.prepare(`SELECT m.id,m.provider,m.source_account_id,m.source_thread_id,m.source_message_id,
        m.author_identity_id,m.direction,m.occurred_at,m.observed_at,m.content,m.content_type,m.delivery_state,
        m.reply_to_source_message_id,m.deleted_at,
        (SELECT COUNT(*) FROM record_message_attachments a WHERE a.message_id=m.id) AS attachment_count
      FROM record_messages m
      WHERE m.owner_id=? AND m.conversation_id=?
        AND (? IS NULL OR m.occurred_at<? OR (m.occurred_at=? AND m.id<?))
      ORDER BY m.occurred_at DESC,m.id DESC LIMIT ?`)
            .all(owner, conversation, boundary?.at ?? null, boundary?.at ?? null, boundary?.at ?? null, boundary?.id ?? null, boundedLimit + 1);
        const hasMore = rows.length > boundedLimit;
        const messages = rows.slice(0, boundedLimit).map(row => ({ ...row, attachment_count: Number(row.attachment_count) }));
        const last = messages.at(-1);
        return { messages, nextCursor: hasMore && last ? encodeCursor(last.occurred_at, last.id) : null };
    }
    listAttachments(ownerId, messageId) {
        return this.db.prepare(`SELECT a.source_attachment_id,a.filename,a.content_type,a.byte_size,a.sha256,a.observed_at
      FROM record_message_attachments a JOIN record_messages m ON m.id=a.message_id
      WHERE m.owner_id=? AND m.id=? ORDER BY a.source_attachment_id`)
            .all(required(ownerId, 'ownerId', 200), required(messageId, 'messageId'));
    }
    claimProcessing({ ownerId, workerId, now, leaseSeconds = 60, limit = 10 }) {
        const owner = required(ownerId, 'ownerId', 200);
        const worker = required(workerId, 'workerId', 200);
        const claimedAt = timestamp(now, 'now');
        if (!Number.isInteger(leaseSeconds) || leaseSeconds < 1 || leaseSeconds > 3600)
            throw new TypeError('leaseSeconds is invalid');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100)
            throw new TypeError('limit is invalid');
        const expiresAt = new Date(Date.parse(claimedAt) + leaseSeconds * 1000).toISOString();
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const rows = this.db.prepare(`SELECT id,audit_event_id FROM record_processing_outbox
        WHERE owner_id=? AND (state='pending' OR (state='claimed' AND lease_expires_at<=?))
        ORDER BY created_at,id LIMIT ?`).all(owner, claimedAt, limit);
            const update = this.db.prepare(`UPDATE record_processing_outbox SET state='claimed',claim_token=?,claimed_by=?,lease_expires_at=?,updated_at=?
        WHERE id=? AND owner_id=?`);
            const claims = rows.map(row => {
                const claimToken = randomUUID();
                update.run(claimToken, worker, expiresAt, claimedAt, row.id, owner);
                return { id: row.id, auditEventId: row.audit_event_id, claimToken, leaseExpiresAt: expiresAt };
            });
            this.db.exec('COMMIT');
            return claims;
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    completeProcessing({ ownerId, id, claimToken, completedAt }) {
        const completed = timestamp(completedAt, 'completedAt');
        const result = this.db.prepare(`UPDATE record_processing_outbox
      SET state='completed',completed_at=?,updated_at=?,lease_expires_at=NULL
      WHERE owner_id=? AND id=? AND state='claimed' AND claim_token=?`)
            .run(completed, completed, required(ownerId, 'ownerId', 200), required(id, 'id'), required(claimToken, 'claimToken'));
        if (result.changes !== 1)
            throw new Error('processing claim is missing, completed, or stale');
    }
    createOutboundRequest(input) {
        const ownerId = required(input.ownerId, 'ownerId', 200);
        const requestId = required(input.requestId, 'requestId');
        const conversationId = required(input.conversationId, 'conversationId');
        const provider = required(input.provider, 'provider', 100);
        const sourceAccountId = required(input.sourceAccountId, 'sourceAccountId');
        const sourceThreadId = required(input.sourceThreadId, 'sourceThreadId');
        if (!input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload))
            throw new TypeError('payload must be an object');
        const payloadJson = JSON.stringify(input.payload);
        if (payloadJson.length > 100000)
            throw new TypeError('payload is too large');
        const payloadSha256 = createHash('sha256').update(payloadJson).digest('hex');
        const createdAt = timestamp(input.createdAt, 'createdAt');
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const existing = this.db.prepare(`SELECT id,conversation_id,selected_provider,selected_account_id,selected_thread_id,payload_sha256,state
        FROM record_outbound_requests WHERE owner_id=? AND request_id=?`).get(ownerId, requestId);
            if (existing) {
                const same = existing.conversation_id === conversationId && existing.selected_provider === provider &&
                    existing.selected_account_id === sourceAccountId && existing.selected_thread_id === sourceThreadId &&
                    existing.payload_sha256 === payloadSha256;
                if (!same)
                    throw new Error('requestId is already bound to another payload or route');
                this.db.exec('COMMIT');
                return { id: existing.id, state: existing.state, created: false };
            }
            const id = randomUUID();
            this.db.prepare(`INSERT INTO record_outbound_requests
        (id,owner_id,request_id,conversation_id,selected_provider,selected_account_id,selected_thread_id,payload_sha256,state,created_at,updated_at,payload_json)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, ownerId, requestId, conversationId, provider, sourceAccountId, sourceThreadId, payloadSha256, 'queued', createdAt, createdAt, payloadJson);
            this.db.exec('COMMIT');
            return { id, state: 'queued', created: true };
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    claimOutbound({ ownerId, workerId, now, leaseSeconds = 60, limit = 10 }) {
        const owner = required(ownerId, 'ownerId', 200);
        const worker = required(workerId, 'workerId', 200);
        const claimedAt = timestamp(now, 'now');
        if (!Number.isInteger(leaseSeconds) || leaseSeconds < 1 || leaseSeconds > 3600)
            throw new TypeError('leaseSeconds is invalid');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100)
            throw new TypeError('limit is invalid');
        const expiresAt = new Date(Date.parse(claimedAt) + leaseSeconds * 1000).toISOString();
        this.db.exec('BEGIN IMMEDIATE');
        try {
            this.db.prepare(`UPDATE record_outbound_requests SET state='uncertain',updated_at=?,claim_token=NULL,claimed_by=NULL,lease_expires_at=NULL
        WHERE owner_id=? AND state='dispatching' AND lease_expires_at<=?`).run(claimedAt, owner, claimedAt);
            const rows = this.db.prepare(`SELECT id,request_id,conversation_id,selected_provider,selected_account_id,selected_thread_id,payload_sha256,payload_json
        FROM record_outbound_requests WHERE owner_id=? AND state='queued' AND payload_json IS NOT NULL ORDER BY created_at,id LIMIT ?`).all(owner, limit);
            const update = this.db.prepare(`UPDATE record_outbound_requests SET state='dispatching',claim_token=?,claimed_by=?,lease_expires_at=?,updated_at=?
        WHERE id=? AND owner_id=? AND state='queued'`);
            const claims = rows.map(row => {
                const claimToken = randomUUID();
                const result = update.run(claimToken, worker, expiresAt, claimedAt, row.id, owner);
                if (result.changes !== 1)
                    throw new Error('outbound request claim conflict');
                return { id: row.id, requestId: row.request_id, conversationId: row.conversation_id,
                    provider: row.selected_provider, sourceAccountId: row.selected_account_id, sourceThreadId: row.selected_thread_id,
                    payloadSha256: row.payload_sha256, payload: JSON.parse(row.payload_json), claimToken, leaseExpiresAt: expiresAt };
            });
            this.db.exec('COMMIT');
            return claims;
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    finishOutbound({ ownerId, id, claimToken, state, completedAt }) {
        const finalState = required(state, 'state', 20);
        if (!['uncertain', 'accepted', 'failed'].includes(finalState))
            throw new TypeError('state is not a dispatch outcome');
        const at = timestamp(completedAt, 'completedAt');
        const result = this.db.prepare(`UPDATE record_outbound_requests
      SET state=?,updated_at=?,claim_token=NULL,claimed_by=NULL,lease_expires_at=NULL
      WHERE owner_id=? AND id=? AND state='dispatching' AND claim_token=?`)
            .run(finalState, at, required(ownerId, 'ownerId', 200), required(id, 'id'), required(claimToken, 'claimToken'));
        if (result.changes !== 1)
            throw new Error('outbound claim is missing, completed, or stale');
    }
    reconcileOutboundEcho({ ownerId, id, provider, sourceAccountId, sourceThreadId, sourceMessageId, deliveryState = 'accepted', observedAt }) {
        const state = required(deliveryState, 'deliveryState', 20);
        if (!['accepted', 'delivered', 'read'].includes(state))
            throw new TypeError('deliveryState is not source evidence');
        const at = timestamp(observedAt, 'observedAt');
        const result = this.db.prepare(`UPDATE record_outbound_requests
      SET state=?,source_message_id=?,updated_at=?,claim_token=NULL,claimed_by=NULL,lease_expires_at=NULL
      WHERE owner_id=? AND id=? AND selected_provider=? AND selected_account_id=? AND selected_thread_id=?
        AND (source_message_id IS NULL OR source_message_id=?)
        AND updated_at<=?
        AND (state IN ('dispatching','uncertain')
          OR (state='accepted' AND ? IN ('accepted','delivered','read'))
          OR (state='delivered' AND ? IN ('delivered','read'))
          OR (state='read' AND ?='read'))`)
            .run(state, required(sourceMessageId, 'sourceMessageId'), at, required(ownerId, 'ownerId', 200), required(id, 'id'), required(provider, 'provider', 100), required(sourceAccountId, 'sourceAccountId'), required(sourceThreadId, 'sourceThreadId'), required(sourceMessageId, 'sourceMessageId'), at, state, state, state);
        if (result.changes !== 1)
            throw new Error('outbound request or selected route does not match source evidence');
    }
}
export function openConversationRecords(dbPath = ':memory:') {
    return new ConversationRecords(dbPath);
}
