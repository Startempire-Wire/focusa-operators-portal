import { createHash } from 'node:crypto';
import { NOTIFICATION_SCHEMA, NOTIFICATION_KINDS, token, notificationPreferences, assertNotificationPreferences, assertNotificationPublication } from '../shared/portal-notifications.mjs';
const canonical = v => JSON.stringify(v, (_k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
const hash = v => createHash('sha256').update(canonical(v)).digest('hex');
const fail = (status, message, code = 'notification_operation_rejected') => { throw Object.assign(Error(message), { status, code }); };
const json = v => v ? JSON.parse(v) : null;
const exact = (input, keys) => { if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => !keys.includes(k)))
    fail(400, 'Use a supported notification operation.'); };
export class PortalNotificationService {
    constructor({ db, installationId, canRead, canPublish = () => false, canReadTechnical = () => false, verifyEvidence = null, onChanged = null, now = Date.now, maxHistory = 500, maxDedupe = 10000, maxEvidenceAgeMs = 300000 } = {}) {
        this.db = db;
        this.installationIdDependency = installationId;
        this.canRead = canRead;
        this.canPublish = canPublish;
        this.canReadTechnical = canReadTechnical;
        this.verifyEvidence = verifyEvidence;
        this.onChanged = onChanged;
        this.now = now;
        this.maxHistory = maxHistory;
        this.maxDedupe = maxDedupe;
        this.maxEvidenceAgeMs = maxEvidenceAgeMs;
        this.preferences = this.preferences.bind(this);
        this.permitted = this.permitted.bind(this);
        this.project = this.project.bind(this);
        this.list = this.list.bind(this);
        this.read = this.read.bind(this);
        this.save = this.save.bind(this);
        this.publish = this.publish.bind(this);
        this.publication = this.publication.bind(this);
        this.request = this.request.bind(this);
        this.acknowledge = this.acknowledge.bind(this);
        this.currentRevision = this.currentRevision.bind(this);
        this.execute = this.execute.bind(this);
        if (!this.db?.prepare || !this.db?.exec || !token(this.installationIdDependency) || [this.canRead, this.canPublish, this.canReadTechnical, this.now].some(f => typeof f !== 'function') || this.verifyEvidence !== null && typeof this.verifyEvidence !== 'function' || this.onChanged !== null && typeof this.onChanged !== 'function' || !Number.isInteger(this.maxHistory) || this.maxHistory < 1 || this.maxHistory > 2000 || !Number.isInteger(this.maxDedupe) || this.maxDedupe < this.maxHistory || this.maxDedupe > 100000 || !Number.isInteger(this.maxEvidenceAgeMs) || this.maxEvidenceAgeMs < 1000 || this.maxEvidenceAgeMs > 3600000)
            throw Error('Explicit bounded notification owner and permissions required');
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_notification_events(installation_id TEXT NOT NULL,producer TEXT NOT NULL,event_id TEXT NOT NULL,sequence INTEGER NOT NULL,payload_hash TEXT NOT NULL,audience TEXT NOT NULL,recipients_json TEXT NOT NULL,payload_json TEXT,proof_json TEXT NOT NULL,recorded_at TEXT NOT NULL,PRIMARY KEY(installation_id,producer,event_id),UNIQUE(installation_id,sequence));
 CREATE TABLE IF NOT EXISTS portal_notification_preferences(installation_id TEXT NOT NULL,actor TEXT NOT NULL,revision INTEGER NOT NULL,preferences_json TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(installation_id,actor));
 CREATE TABLE IF NOT EXISTS portal_notification_preferences_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,PRIMARY KEY(installation_id,actor,request_id));
 CREATE TABLE IF NOT EXISTS portal_notification_acknowledgements(installation_id TEXT NOT NULL,actor TEXT NOT NULL,event_sequence INTEGER NOT NULL,acknowledged_at TEXT NOT NULL,PRIMARY KEY(installation_id,actor,event_sequence));
 CREATE TABLE IF NOT EXISTS portal_notification_ack_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,event_sequence INTEGER NOT NULL,event_id TEXT NOT NULL,acknowledged_at TEXT NOT NULL,PRIMARY KEY(installation_id,actor,request_id));`);
        this.authorize = actor => { if (!token(actor) || this.canRead(actor) !== true)
            fail(403, 'These updates are not available for this account.'); };
        this.stamp = () => new Date(this.now()).toISOString();
        this.scope = actor => ({ schema: NOTIFICATION_SCHEMA, installationId: this.installationIdDependency, saveScope: hash({ installationId: this.installationIdDependency, actor }), technicalAuthorized: this.canReadTechnical(actor) === true });
        this.transaction = fn => { this.db.exec('BEGIN IMMEDIATE'); try {
            const value = fn();
            this.db.exec('COMMIT');
            return value;
        }
        catch (e) {
            this.db.exec('ROLLBACK');
            throw e;
        } };
        this.changed = kind => { try {
            const result = this.onChanged?.({ installationId: this.installationIdDependency, kind });
            if (result?.catch)
                result.catch(() => { });
        }
        catch { /* Saved canonical state is not rolled back for an optional local-change hint. */ } };
        this.readPublication = this.publication;
        this.savePreferences = this.save;
    }
    preferences(actor) { this.authorize(actor); const r = this.db.prepare('SELECT * FROM portal_notification_preferences WHERE installation_id=? AND actor=?').get(this.installationIdDependency, actor); const p = r ? assertNotificationPreferences(json(r.preferences_json)) : notificationPreferences(); if (this.canReadTechnical(actor) !== true) {
        p.technicalMode = false;
        p.categories.technical = false;
    } return { ...this.scope(actor), kind: 'preferences', revision: r?.revision ?? 0, preferences: p, technicalAuthorized: this.canReadTechnical(actor) === true, updatedAt: r?.updated_at ?? null }; }
    permitted(actor, row) { return row && json(row.recipients_json).includes(actor) && (row.audience !== 'technical' || this.canReadTechnical(actor) === true); }
    project(actor, row) { if (!this.permitted(actor, row) || !row.payload_json)
        return null; const p = json(row.payload_json), ack = this.db.prepare('SELECT acknowledged_at FROM portal_notification_acknowledgements WHERE installation_id=? AND actor=? AND event_sequence=?').get(this.installationIdDependency, actor, row.sequence); return { ...p, acknowledgedAt: ack?.acknowledged_at ?? null }; }
    list(actor, { afterSequence = 0, limit = 50, audience = 'business' } = {}) {
        this.authorize(actor);
        if (!['business', 'technical'].includes(audience) || !Number.isSafeInteger(afterSequence) || afterSequence < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100)
            fail(400, 'Use a bounded notification page.');
        if (audience === 'technical' && this.canReadTechnical(actor) !== true)
            fail(403, 'Technical updates belong to the assigned agent or developer view.');
        const rows = this.db.prepare('SELECT * FROM portal_notification_events WHERE installation_id=? AND sequence>? AND payload_json IS NOT NULL AND audience=? ORDER BY sequence').all(this.installationIdDependency, afterSequence, audience), visible = rows.filter(r => this.permitted(actor, r)), events = (afterSequence === 0 ? visible.slice(-limit) : visible.slice(0, limit)).map(r => this.project(actor, r));
        const retained = this.db.prepare('SELECT MIN(sequence) n FROM portal_notification_events WHERE installation_id=? AND payload_json IS NOT NULL').get(this.installationIdDependency).n, latest = this.db.prepare('SELECT COALESCE(MAX(sequence),0) n FROM portal_notification_events WHERE installation_id=?').get(this.installationIdDependency).n;
        return { ...this.scope(actor), kind: 'events', audience, events, nextSequence: afterSequence === 0 ? latest : events.at(-1)?.sequence ?? Math.max(afterSequence, latest), hasMore: afterSequence > 0 && visible.length > events.length, historyTruncated: afterSequence === 0 ? visible.length > events.length : retained !== null && afterSequence < retained - 1, coverage: 'Retained verified notification transitions only. A notification is not the underlying work record or delivery proof.' };
    }
    read(actor, id) { this.authorize(actor); if (!token(id))
        fail(400, 'Use the original update reference.'); const row = this.db.prepare('SELECT * FROM portal_notification_events WHERE installation_id=? AND sequence=(SELECT sequence FROM portal_notification_events WHERE installation_id=? AND payload_json IS NOT NULL AND json_extract(payload_json,\'$.id\')=?)').get(this.installationIdDependency, this.installationIdDependency, id), event = this.project(actor, row); return { ...this.scope(actor), kind: event ? 'event' : 'not-found', event }; }
    save(actor, input) {
        this.authorize(actor);
        exact(input, ['operation', 'requestId', 'expectedRevision', 'preferences']);
        if (!token(input.requestId) || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0)
            fail(400, 'Use the original settings change and current revision.');
        const p = assertNotificationPreferences(input.preferences);
        if (this.canReadTechnical(actor) !== true && (p.technicalMode || p.categories.technical))
            fail(403, 'Technical updates belong to the assigned agent or developer view.');
        const h = hash({ operation: 'preferences-save', expectedRevision: input.expectedRevision, preferences: p });
        let replayed = false;
        this.transaction(() => { if (this.db.prepare('SELECT 1 FROM portal_notification_ack_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, input.requestId))
            fail(409, 'This reference belongs to a different update action.'); const previous = this.db.prepare('SELECT * FROM portal_notification_preferences_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, input.requestId); if (previous) {
            if (previous.payload_hash !== h)
                fail(409, 'This reference belongs to a different settings change.');
            replayed = true;
            return;
        } if (this.preferences(actor).revision !== input.expectedRevision)
            fail(409, 'Notification settings changed. Read the current revision first.'); const revision = input.expectedRevision + 1; this.db.prepare('INSERT OR REPLACE INTO portal_notification_preferences VALUES(?,?,?,?,?)').run(this.installationIdDependency, actor, revision, JSON.stringify(p), this.stamp()); this.db.prepare('INSERT INTO portal_notification_preferences_requests VALUES(?,?,?,?,?)').run(this.installationIdDependency, actor, input.requestId, h, revision); });
        if (!replayed)
            this.changed('notification-preferences');
        const applied = this.db.prepare('SELECT applied_revision FROM portal_notification_preferences_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, input.requestId);
        return { ...this.preferences(actor), requestId: input.requestId, replayed, appliedRevision: applied.applied_revision, requestReceipt: { requestId: input.requestId, requestHash: h, kind: 'preferences-save', appliedRevision: applied.applied_revision } };
    }
    async publish(actor, value) {
        this.authorize(actor);
        if (this.canPublish(actor) !== true || !this.verifyEvidence)
            fail(403, 'Only an assigned source-backed producer can create these updates.');
        const input = assertNotificationPublication(value), h = hash(input), kind = NOTIFICATION_KINDS[input.kind];
        const old = this.db.prepare('SELECT * FROM portal_notification_events WHERE installation_id=? AND producer=? AND event_id=?').get(this.installationIdDependency, actor, input.eventId);
        if (old) {
            if (old.payload_hash !== h)
                fail(409, 'This update reference already belongs to a different transition.');
            return { ...this.publication(actor, input.eventId).receipt, replayed: true };
        }
        if (kind.audience === 'technical' && this.canReadTechnical(actor) !== true)
            fail(403, 'Technical updates belong to the assigned agent or developer view.');
        const proof = await this.verifyEvidence({ installationId: this.installationIdDependency, producer: actor, event: structuredClone(input) });
        if (!proof || proof.verified !== true || proof.currentTransition !== true || proof.meaningfulChange !== true || proof.installationId !== this.installationIdDependency || proof.sourceRef !== input.sourceRef || proof.transitionRef !== input.transitionRef || proof.kind !== input.kind || proof.observedAt !== input.observedAt || typeof proof.receiptRef !== 'string' || !proof.receiptRef || proof.receiptRef.length > 500 || !Array.isArray(proof.recipients) || !proof.recipients.length || proof.recipients.length > 100 || proof.recipients.some(a => !token(a) || this.canRead(a) !== true || kind.audience === 'technical' && this.canReadTechnical(a) !== true) || input.kind === 'work.completed' && proof.completionVerified !== true || Date.parse(input.observedAt) > this.now() + 30000 || this.now() - Date.parse(input.observedAt) > this.maxEvidenceAgeMs)
            fail(412, 'The current meaningful work change has not been verified.');
        let sequence, replayed = false;
        this.transaction(() => {
            const duplicate = this.db.prepare('SELECT * FROM portal_notification_events WHERE installation_id=? AND producer=? AND event_id=?').get(this.installationIdDependency, actor, input.eventId);
            if (duplicate) {
                if (duplicate.payload_hash !== h)
                    fail(409, 'This update reference already belongs to a different transition.');
                sequence = duplicate.sequence;
                replayed = true;
                return;
            }
            if (this.db.prepare('SELECT COUNT(*) n FROM portal_notification_events WHERE installation_id=?').get(this.installationIdDependency).n >= this.maxDedupe)
                fail(503, 'Update retention needs an assigned operator review before more updates can be recorded.');
            sequence = this.db.prepare('SELECT COALESCE(MAX(sequence),0)+1 n FROM portal_notification_events WHERE installation_id=?').get(this.installationIdDependency).n;
            const safeSummary = typeof proof.businessSummary === 'string' && proof.businessSummary.trim() && proof.businessSummary.length <= 400 && !/[<>\x00-\x1f\x7f]/.test(proof.businessSummary) && !/(?:https?:\/\/|file:\/\/|\/home\/|\/srv\/|Bearer\s|password\s*[=:]|api[_-]?key\s*[=:]|Traceback|Error:)/i.test(proof.businessSummary) ? proof.businessSummary.trim() : null;
            const id = 'notification:' + hash({ installationId: this.installationIdDependency, producer: actor, eventId: input.eventId }).slice(0, 40), event = { schema: NOTIFICATION_SCHEMA, id, sequence, kind: input.kind, category: kind.category, audience: kind.audience, title: kind.title, summary: safeSummary ?? kind.summary, severity: kind.category === 'completion' ? 'important' : input.severity, href: input.href, observedAt: input.observedAt, recordedAt: this.stamp(), verified: true };
            this.db.prepare('INSERT INTO portal_notification_events VALUES(?,?,?,?,?,?,?,?,?,?)').run(this.installationIdDependency, actor, input.eventId, sequence, h, kind.audience, JSON.stringify([...new Set(proof.recipients)]), JSON.stringify(event), JSON.stringify({ sourceRef: input.sourceRef, transitionRef: input.transitionRef, observedAt: input.observedAt, receiptRef: proof.receiptRef, verifiedAt: this.stamp(), completionVerified: proof.completionVerified === true }), this.stamp());
            this.db.prepare('UPDATE portal_notification_events SET payload_json=NULL WHERE installation_id=? AND sequence NOT IN (SELECT sequence FROM portal_notification_events WHERE installation_id=? ORDER BY sequence DESC LIMIT ?)').run(this.installationIdDependency, this.installationIdDependency, this.maxHistory);
            this.db.prepare('DELETE FROM portal_notification_acknowledgements WHERE installation_id=? AND event_sequence NOT IN (SELECT sequence FROM portal_notification_events WHERE installation_id=? AND payload_json IS NOT NULL)').run(this.installationIdDependency, this.installationIdDependency);
        });
        if (!replayed)
            this.changed('notification-recorded');
        return { ...this.publication(actor, input.eventId).receipt, replayed };
    }
    publication(actor, eventId) { this.authorize(actor); if (this.canPublish(actor) !== true)
        fail(403, 'Only an assigned source-backed producer can read this publication receipt.'); if (!token(eventId))
        fail(400, 'Use the original publication reference.'); const row = this.db.prepare('SELECT * FROM portal_notification_events WHERE installation_id=? AND producer=? AND event_id=?').get(this.installationIdDependency, actor, eventId), receipt = row ? { ...this.scope(actor), kind: 'published', eventId, sequence: row.sequence, event: null, requestReceipt: { requestId: eventId, eventId, requestHash: row.payload_hash, kind: 'publish', sequence: row.sequence } } : null; return { ...this.scope(actor), kind: receipt ? 'publication' : 'not-found', receipt }; }
    request(actor, requestId) { this.authorize(actor); if (!token(requestId))
        fail(400, 'Use the original update action reference.'); const p = this.db.prepare('SELECT * FROM portal_notification_preferences_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, requestId), a = this.db.prepare('SELECT * FROM portal_notification_ack_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, requestId), requestReceipt = p ? { requestId, requestHash: p.payload_hash, kind: 'preferences-save', appliedRevision: p.applied_revision } : a ? { requestId, requestHash: a.payload_hash, kind: 'acknowledge', id: a.event_id, operation: 'acknowledge', sequence: a.event_sequence, acknowledgedAt: a.acknowledged_at } : null, receipt = p ? { ...this.preferences(actor), appliedRevision: p.applied_revision, requestReceipt } : a ? { ...this.read(actor, a.event_id), kind: 'acknowledged', requestReceipt } : null; return { ...this.scope(actor), kind: p || a ? 'request' : 'not-found', request: p ? { requestId, operation: 'preferences-save', state: 'applied', appliedRevision: p.applied_revision } : a ? { requestId, operation: 'acknowledge', state: 'applied', sequence: a.event_sequence, acknowledgedAt: a.acknowledged_at } : null, receipt }; }
    acknowledge(actor, input) {
        this.authorize(actor);
        exact(input, ['operation', 'id', 'requestId']);
        if (!token(input.id) || !token(input.requestId))
            fail(400, 'Use the original update and acknowledgement references.');
        const h = hash({ operation: 'acknowledge', id: input.id });
        let replayed = false;
        this.transaction(() => {
            if (this.db.prepare('SELECT 1 FROM portal_notification_preferences_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, input.requestId))
                fail(409, 'This reference belongs to a different update action.');
            const old = this.db.prepare('SELECT * FROM portal_notification_ack_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationIdDependency, actor, input.requestId);
            if (old) {
                if (old.payload_hash !== h)
                    fail(409, 'This reference belongs to a different acknowledgement.');
                replayed = true;
                return;
            }
            const result = this.read(actor, input.id);
            if (!result.event)
                fail(404, 'This update is not available for this account.');
            const at = this.stamp();
            this.db.prepare('INSERT OR IGNORE INTO portal_notification_acknowledgements VALUES(?,?,?,?)').run(this.installationIdDependency, actor, result.event.sequence, at);
            const actual = this.db.prepare('SELECT acknowledged_at FROM portal_notification_acknowledgements WHERE installation_id=? AND actor=? AND event_sequence=?').get(this.installationIdDependency, actor, result.event.sequence);
            this.db.prepare('INSERT INTO portal_notification_ack_requests VALUES(?,?,?,?,?,?,?)').run(this.installationIdDependency, actor, input.requestId, h, result.event.sequence, input.id, actual.acknowledged_at);
        });
        if (!replayed)
            this.changed('notification-acknowledged');
        return { ...this.read(actor, input.id), kind: 'acknowledged', requestId: input.requestId, replayed, receipt: this.request(actor, input.requestId).receipt, requestReceipt: this.request(actor, input.requestId).receipt.requestReceipt, meaning: 'Acknowledgement only hides this update. It does not approve or complete work.' };
    }
    get installationId() { return this.installationIdDependency; }
    currentRevision(actor) { this.authorize(actor); return { preferences: this.preferences(actor).revision, events: this.db.prepare('SELECT COALESCE(MAX(sequence),0) n FROM portal_notification_events WHERE installation_id=?').get(this.installationIdDependency).n }; }
    async execute(actor, input) { this.authorize(actor); if (input?.installationId !== undefined)
        fail(400, 'Installation scope is supplied by the authenticated owner.'); switch (input?.operation) {
        case 'list':
            exact(input, ['operation', 'afterSequence', 'limit', 'audience']);
            return this.list(actor, input);
        case 'read':
            exact(input, ['operation', 'id']);
            return this.read(actor, input.id);
        case 'request':
            exact(input, ['operation', 'requestId']);
            return this.request(actor, input.requestId);
        case 'publication':
            exact(input, ['operation', 'eventId']);
            return this.publication(actor, input.eventId);
        case 'acknowledge': return this.acknowledge(actor, input);
        case 'preferences':
            exact(input, ['operation']);
            return this.preferences(actor);
        case 'preferences-save': return this.save(actor, input);
        case 'publish':
            exact(input, ['operation', 'event']);
            return this.publish(actor, input.event);
        default: fail(400, 'Use a supported notification operation.');
    } }
}
/** One canonical installation/actor-scoped owner on the existing injected SQLite database.
 * No timers, polling, provider reads, source mutation, external transport or scheduler.
 * Only the trusted installation evidence resolver may establish recipients/current transition.
 */
export function createPortalNotificationService({ db, installationId, canRead, canPublish = () => false, canReadTechnical = () => false, verifyEvidence = null, onChanged = null, now = Date.now, maxHistory = 500, maxDedupe = 10000, maxEvidenceAgeMs = 300000 } = {}) {
    return new PortalNotificationService(arguments[0]);
}
/** Same owner for authenticated HTTP and typed CLI/MCP adapters; no caller-supplied actor. */
export async function handleNotificationHttp({ req, url, service, actor }) {
    try {
        if (!service)
            fail(503, 'Business updates are not connected.');
        let input;
        if (req.method === 'GET') {
            if ([...url.searchParams.keys()].some(k => !['operation', 'afterSequence', 'limit', 'id', 'requestId', 'eventId', 'audience'].includes(k)) || [...url.searchParams.keys()].some(k => url.searchParams.getAll(k).length !== 1))
                fail(400, 'Use a supported update query.');
            input = Object.fromEntries(url.searchParams);
            if (input.requestId && (!input.operation || input.operation === 'preferences'))
                input.operation = 'request';
            input.operation ??= 'list';
            for (const k of ['afterSequence', 'limit'])
                if (input[k] !== undefined) {
                    if (!/^\d+$/.test(input[k]))
                        fail(400, 'Use bounded update page values.');
                    input[k] = Number(input[k]);
                }
            if (!['list', 'read', 'preferences', 'request', 'publication'].includes(input.operation))
                fail(405, 'Use a confirmed update action.');
        }
        else if (req.method === 'POST') {
            const parts = [];
            let bytes = 0;
            for await (const chunk of req) {
                bytes += chunk.length;
                if (bytes > 20000)
                    fail(413, 'Keep the update request short.');
                parts.push(chunk);
            }
            try {
                input = JSON.parse(Buffer.concat(parts).toString('utf8'));
            }
            catch {
                fail(400, 'The update request could not be read.');
            }
            if (!['acknowledge', 'preferences-save', 'publish'].includes(input?.operation))
                fail(405, 'Use a supported update action.');
        }
        else
            fail(405, 'Use a supported update action.');
        return { status: 200, body: await service.execute(actor, input) };
    }
    catch (error) {
        return { status: error.status ?? 503, body: { error: error.status ? error.message : 'The update result needs checking. Read the original operation before trying again.', code: error.code ?? 'notification_operation_failed' } };
    }
}
