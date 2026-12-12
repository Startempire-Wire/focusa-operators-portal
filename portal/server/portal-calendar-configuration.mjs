import { meetingRecipientValid } from '../shared/portal-calendar-settings.mjs';
import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { portalActorScope } from './portal-settings.mjs';
import { calendarHref, calendarProviderValid, calendarTimeZone } from '../shared/portal-calendar.mjs';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+:]{1,120}$/.test(v);
const exact = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join(',') === [...keys].sort().join(',');
const canonical = v => JSON.stringify(v, (_k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
const hash = v => createHash('sha256').update(canonical(v)).digest('hex');
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const email = meetingRecipientValid;
const plain = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[\x00-\x1f<>]/.test(v);
export class PortalCalendarConfiguration {
    constructor({ db, installationId, readActors, editActors = [], shareActors = [], catalogReader = null, initialSelection = { calendarIds: [], meetingBindingId: null }, shareSender = null, shareReconciler = null, shareSignature = '', effectTimeoutMs = 15000, now = Date.now, catalogMaxAgeMs = 120000 } = {}) {
        this.db = db;
        this.installationId = installationId;
        this.readActors = readActors;
        this.editActors = editActors;
        this.shareActors = shareActors;
        this.catalogReader = catalogReader;
        this.initialSelection = initialSelection;
        this.shareSender = shareSender;
        this.shareReconciler = shareReconciler;
        this.shareSignature = shareSignature;
        this.effectTimeoutMs = effectTimeoutMs;
        this.now = now;
        this.catalogMaxAgeMs = catalogMaxAgeMs;
        this.bounded = this.bounded.bind(this);
        this.authorize = this.authorize.bind(this);
        this.selectionValid = this.selectionValid.bind(this);
        this.saved = this.saved.bind(this);
        this.catalog = this.catalog.bind(this);
        this.read = this.read.bind(this);
        this.receipt = this.receipt.bind(this);
        this.checkRequest = this.checkRequest.bind(this);
        this.verifiedSend = this.verifiedSend.bind(this);
        this.insert = this.insert.bind(this);
        this.save = this.save.bind(this);
        this.prepareShare = this.prepareShare.bind(this);
        this.sendShare = this.sendShare.bind(this);
        this.currentRevision = this.currentRevision.bind(this);
        this.selection = this.selection.bind(this);
        if (!this.db || !token(this.installationId) || !Array.isArray(this.readActors) || !this.readActors.length || !Array.isArray(this.editActors) || !Array.isArray(this.shareActors) || !Number.isFinite(this.effectTimeoutMs) || this.effectTimeoutMs < 1 || this.effectTimeoutMs > 30000 || [...this.readActors, ...this.editActors, ...this.shareActors].some(a => !token(a) || !this.readActors.includes(a)) || this.catalogReader !== null && typeof this.catalogReader !== 'function' || this.shareSender !== null && typeof this.shareSender !== 'function' || this.shareReconciler !== null && typeof this.shareReconciler !== 'function' || typeof this.shareSignature !== 'string' || this.shareSignature.length > 500 || /[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(this.shareSignature))
            throw Error('Explicit authorized calendar configuration required');
        this.allowed = new Set(this.readActors);
        this.editors = new Set(this.editActors);
        this.senders = new Set(this.shareActors);
        this.stamp = () => new Date(this.now()).toISOString();
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_calendar_revisions(installation_id TEXT NOT NULL,revision INTEGER NOT NULL,selection_json TEXT NOT NULL,actor TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(installation_id,revision));
 CREATE TABLE IF NOT EXISTS portal_calendar_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,operation TEXT NOT NULL,state TEXT NOT NULL,result_json TEXT,PRIMARY KEY(installation_id,actor,request_id));`);
        this.baseline = this.selectionValid(this.initialSelection);
        this.dbFile = this.db.prepare('PRAGMA database_list').all().find(row => row.name === 'main')?.file;
        this.selectionDescriptor = Object.freeze({ installationId: this.installationId, databasePath: this.dbFile ? realpathSync(this.dbFile) : null, initialSelectionHash: hash({ calendarIds: [...this.baseline.calendarIds].sort() }), initialSelectedCount: this.baseline.calendarIds.length });
        this.latest = () => this.db.prepare('SELECT * FROM portal_calendar_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 1').get(this.installationId);
        this.row = (actor, id) => this.db.prepare('SELECT * FROM portal_calendar_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, id);
        this.reconciling = new Map();
        this.reconcileDue = new Map();
        this.canRead = actor => this.allowed.has(actor);
    }
    async bounded(effect, request) { const controller = new AbortController(); let timer; try {
        return await Promise.race([effect({ ...request, signal: controller.signal }), new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('Bounded source response unavailable')); }, this.effectTimeoutMs); })]);
    }
    finally {
        clearTimeout(timer);
    } }
    authorize(actor, write = false) { if (!(write ? this.editors : this.allowed).has(actor))
        fail(403, 'These calendar choices are not available for this account.'); }
    selectionValid(s) { if (!exact(s, ['calendarIds', 'meetingBindingId']) || !Array.isArray(s.calendarIds) || s.calendarIds.length > 6 || s.calendarIds.some(id => !token(id)) || new Set(s.calendarIds).size !== s.calendarIds.length || s.meetingBindingId !== null && !token(s.meetingBindingId))
        fail(400, 'Choose up to six connected calendars and one approved meeting page.'); return structuredClone(s); }
    saved() { const row = this.latest(); return { revision: row?.revision ?? 0, selection: row ? JSON.parse(row.selection_json) : structuredClone(this.baseline) }; }
    async catalog() {
        if (!this.catalogReader)
            return { state: 'unavailable', checkedAt: null, calendars: [], meetingBindings: [], hasMore: false };
        try {
            const c = await this.catalogReader({ installationId: this.installationId });
            if (c?.installationId !== this.installationId || !['current', 'partial'].includes(c.state) || !Number.isFinite(Date.parse(c.checkedAt)) || Date.parse(c.checkedAt) > this.now() + 60000 || this.now() - Date.parse(c.checkedAt) > this.catalogMaxAgeMs || !Array.isArray(c.calendars) || c.calendars.length > 100 || !Array.isArray(c.meetingBindings) || c.meetingBindings.length > 20 || typeof c.hasMore !== 'boolean')
                throw Error('Invalid catalog');
            const seen = new Set();
            for (const e of c.calendars) {
                if (!exact(e, ['id', 'label', 'primary', 'timeZone', 'provider', 'readAuthorized']) || !token(e.id) || seen.has(e.id) || !plain(e.label, 160) || !calendarProviderValid(e.provider) || e.provider === null || !calendarTimeZone(e.timeZone) || typeof e.primary !== 'boolean' || e.readAuthorized !== true)
                    throw Error('Invalid calendar binding');
                seen.add(e.id);
            }
            const meetings = new Set();
            for (const m of c.meetingBindings) {
                if (!exact(m, ['id', 'label', 'href', 'durationMinutes', 'provider', 'calendarProviderId', 'state', 'bookingEntitlement', 'purpose', 'sharePolicy']) || !token(m.id) || meetings.has(m.id) || !plain(m.label, 160) || !calendarProviderValid(m.provider) || m.provider === null || m.provider.id !== 'cal-diy' || calendarHref(m.href) !== m.href || m.calendarProviderId !== 'google-calendar' || m.state !== 'verified' || m.bookingEntitlement !== 'checked-by-meeting-service' || !['general-meeting', 'paid-client-service'].includes(m.purpose) || m.sharePolicy !== (m.purpose === 'general-meeting' ? 'public-link' : 'service-eligibility-required') || !Number.isInteger(m.durationMinutes) || m.durationMinutes < 1 || m.durationMinutes > 1440)
                    throw Error('Invalid meeting binding');
                meetings.add(m.id);
            }
            return { state: c.state, checkedAt: c.checkedAt, calendars: structuredClone(c.calendars), meetingBindings: structuredClone(c.meetingBindings), hasMore: c.hasMore };
        }
        catch {
            return { state: 'unavailable', checkedAt: null, calendars: [], meetingBindings: [], hasMore: false };
        }
    }
    async read(actor) { this.authorize(actor); const c = await this.catalog(), s = this.saved(); return { schema: 'portal-calendar-settings.v1', installationId: this.installationId, saveScope: portalActorScope({ installationId: this.installationId, actor }), ...s, canEdit: this.editors.has(actor), canSend: !!this.shareSender && this.senders.has(actor), catalog: c, qualification: 'Select calendars already authorized for this office. Adding a connection does not create a calendar, grant access, book a meeting or establish paid client eligibility.' }; }
    async receipt(actor, id, r, duplicate = true) { return { ...await this.read(actor), appliedRevision: r.applied_revision, duplicate, delivery: r.state, result: r.result_json ? JSON.parse(r.result_json) : null, requestReceipt: { requestId: id, requestHash: r.payload_hash, appliedRevision: r.applied_revision, operation: r.operation, state: r.state } }; }
    async checkRequest(actor, id) {
        this.authorize(actor);
        if (!token(id))
            fail(400, 'Use the original calendar reference.');
        let r = this.row(actor, id);
        const key = actor + ':' + id;
        if (r?.operation === 'send' && r.state === 'uncertain' && this.shareReconciler && this.now() >= (this.reconcileDue.get(key) ?? 0)) {
            if (!this.reconciling.has(key)) {
                this.reconcileDue.set(key, this.now() + 60000);
                const task = (async () => { try {
                    const intent = JSON.parse(r.result_json).intent, result = await this.bounded(this.shareReconciler, { installationId: this.installationId, actor, requestId: id, requestHash: r.payload_hash, ...intent });
                    if (this.verifiedSend(result, actor, id, r.payload_hash))
                        this.db.prepare('UPDATE portal_calendar_requests SET state=?,result_json=? WHERE installation_id=? AND actor=? AND request_id=?').run('sent', JSON.stringify({ intent, auditReference: result.auditReference, providerReadbackVerified: true }), this.installationId, actor, id);
                }
                catch { /* An unreadable Sent record is not an empty or failed send. */ } })().finally(() => this.reconciling.delete(key));
                this.reconciling.set(key, task);
            }
            await this.reconciling.get(key);
            r = this.row(actor, id);
        }
        return r ? this.receipt(actor, id, r) : null;
    }
    verifiedSend(result, actor, id, payloadHash) { return result?.installationId === this.installationId && result.actor === actor && result.requestId === id && result.requestHash === payloadHash && result.state === 'sent' && token(result.auditReference) && result.custodyVerified === true && result.providerReadbackVerified === true; }
    insert(actor, expectedRevision, requestId, payloadHash, selection, operation, state, result = null) { const revision = expectedRevision + 1; this.db.prepare('INSERT INTO portal_calendar_revisions VALUES(?,?,?,?,?)').run(this.installationId, revision, JSON.stringify(selection), actor, this.stamp()); this.db.prepare('INSERT INTO portal_calendar_requests VALUES(?,?,?,?,?,?,?,?)').run(this.installationId, actor, requestId, payloadHash, revision, operation, state, result ? JSON.stringify(result) : null); return this.row(actor, requestId); }
    async save(actor, expectedRevision, input, requestId) {
        this.authorize(actor, true);
        if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !token(requestId))
            fail(400, 'Keep the original calendar save reference.');
        const selection = this.selectionValid(input), payloadHash = hash({ operation: 'save', expectedRevision, selection }), prior = this.row(actor, requestId);
        if (prior) {
            if (prior.payload_hash !== payloadHash)
                fail(409, 'That original reference belongs to a different change.');
            return this.receipt(actor, requestId, prior);
        }
        const c = await this.catalog();
        if (c.state === 'unavailable')
            fail(503, 'Your operating partner needs to restore the authorized calendar list before these choices can change.');
        if (selection.calendarIds.some(id => !c.calendars.some(e => e.id === id)) || selection.meetingBindingId !== null && !c.meetingBindings.some(m => m.id === selection.meetingBindingId))
            fail(403, 'Choose only calendars and meeting pages currently authorized for this office.');
        this.db.exec('BEGIN IMMEDIATE');
        let r;
        try {
            const again = this.row(actor, requestId);
            if (again) {
                if (again.payload_hash !== payloadHash)
                    fail(409, 'That original reference belongs to another change.');
                this.db.exec('COMMIT');
                return this.receipt(actor, requestId, again);
            }
            if (this.saved().revision !== expectedRevision)
                fail(409, 'Calendar choices changed. Reload before saving your draft.');
            r = this.insert(actor, expectedRevision, requestId, payloadHash, selection, 'save', 'saved');
            this.db.exec('COMMIT');
        }
        catch (e) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw e;
        }
        return this.receipt(actor, requestId, r, false);
    }
    async prepareShare(actor, recipient) {
        this.authorize(actor);
        if (!email(recipient))
            fail(400, 'Enter one recipient email address.');
        const snapshot = await this.read(actor), m = snapshot.catalog.meetingBindings.find(x => x.id === snapshot.selection.meetingBindingId);
        if (!m)
            fail(503, 'Your operating partner needs to verify the selected meeting page before its link can be shared.');
        if (m.sharePolicy !== 'public-link')
            fail(403, 'This meeting page requires recipient-specific service eligibility. The client-service connection is not attached here, so its link cannot be shared from this portal.');
        const subject = 'Meeting invitation: ' + m.label, body = 'Hello,\n\nYou can choose a meeting time here:\n' + m.href + '\n\nThe meeting service checks availability and any applicable eligibility. This link does not confirm a booking.' + (this.shareSignature ? '\n\n' + this.shareSignature : '');
        // Sender signature is installation-owned presentation, never a tenant default.
        const draft = { recipient, subject, body, href: m.href, meetingBindingId: m.id };
        return { schema: 'portal-meeting-share.v1', installationId: this.installationId, saveScope: snapshot.saveScope, settingsRevision: snapshot.revision, canSend: snapshot.canSend, sourceCheckedAt: snapshot.catalog.checkedAt, ...draft, shareHash: hash({ revision: snapshot.revision, ...draft }), delivery: 'not-sent', qualification: 'Review this exact recipient and message. Sending a link does not book a meeting or grant client-service eligibility.' };
    }
    async sendShare(actor, input) {
        this.authorize(actor);
        if (!this.senders.has(actor) || !this.shareSender)
            fail(503, 'Your operating partner has not attached the governed email sender. The link can still be reviewed and copied; no email was sent.');
        if (!exact(input, ['expectedRevision', 'requestId', 'recipient', 'shareHash']) || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 || !token(input.requestId) || !/^[a-f0-9]{64}$/.test(input.shareHash) || !email(input.recipient))
            fail(400, 'Keep the reviewed message and its original reference.');
        const payloadHash = hash({ operation: 'send', expectedRevision: input.expectedRevision, recipient: input.recipient, shareHash: input.shareHash }), prior = this.row(actor, input.requestId);
        if (prior) {
            if (prior.payload_hash !== payloadHash)
                fail(409, 'That original reference belongs to a different message.');
            return this.receipt(actor, input.requestId, prior);
        }
        const draft = await this.prepareShare(actor, input.recipient);
        if (draft.settingsRevision !== input.expectedRevision || draft.shareHash !== input.shareHash)
            fail(409, 'The meeting link or reviewed message changed. Review the current message before sending.');
        this.db.exec('BEGIN IMMEDIATE');
        try {
            if (this.saved().revision !== input.expectedRevision)
                fail(409, 'Calendar choices changed before this message.');
            if (this.db.prepare("SELECT 1 FROM portal_calendar_requests WHERE installation_id=? AND actor=? AND state='uncertain' LIMIT 1").get(this.installationId, actor))
                fail(409, 'An earlier email result is uncertain. Your operating partner must reconcile that original message first.');
            this.insert(actor, input.expectedRevision, input.requestId, payloadHash, this.saved().selection, 'send', 'uncertain', { intent: { recipient: draft.recipient, subject: draft.subject, body: draft.body, contentHash: hash({ recipient: draft.recipient, subject: draft.subject, body: draft.body }), meetingBindingId: draft.meetingBindingId, shareHash: draft.shareHash } });
            this.db.exec('COMMIT');
        }
        catch (e) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw e;
        }
        try {
            const result = await this.bounded(this.shareSender, { installationId: this.installationId, actor, requestId: input.requestId, requestHash: payloadHash, recipient: draft.recipient, subject: draft.subject, body: draft.body, contentHash: hash({ recipient: draft.recipient, subject: draft.subject, body: draft.body }), meetingBindingId: draft.meetingBindingId });
            if (this.verifiedSend(result, actor, input.requestId, payloadHash))
                this.db.prepare('UPDATE portal_calendar_requests SET state=?,result_json=? WHERE installation_id=? AND actor=? AND request_id=?').run('sent', JSON.stringify({ ...JSON.parse(this.row(actor, input.requestId).result_json), auditReference: result.auditReference, providerReadbackVerified: true }), this.installationId, actor, input.requestId);
        }
        catch { /* Preserve uncertain original; never replay a possibly sent email. */ }
        return this.receipt(actor, input.requestId, this.row(actor, input.requestId), false);
    }
    currentRevision(actor) { this.authorize(actor); return this.saved().revision; }
    selection(actor) { this.authorize(actor); return this.saved(); }
}
/** Calendar connections are not widget selections, calendar creation or OAuth grants. */
export function createPortalCalendarConfiguration({ db, installationId, readActors, editActors = [], shareActors = [], catalogReader = null, initialSelection = { calendarIds: [], meetingBindingId: null }, shareSender = null, shareReconciler = null, shareSignature = '', effectTimeoutMs = 15000, now = Date.now, catalogMaxAgeMs = 120000 } = {}) {
    return new PortalCalendarConfiguration(arguments[0]);
}
