import { digestOf, validId } from './team-session-model.mjs';
const controls = /[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const textOK = x => typeof x === 'string' && x.trim().length > 0 && Buffer.byteLength(x, 'utf8') <= 4096 && !controls.test(x) && !/[\uD800-\uDFFF]/u.test(x.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ''));
const isoTime = x => typeof x === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(Date.parse(x)).toISOString() === x;
const result = (status, body) => ({ status, body });
const error = (status, code, extra = {}) => result(status, { error: code, ...extra });
const identity = b => ({ v: 1, owner: b.owner, issue: b.issue, sessionId: b.sessionId });
const matches = (x, b) => object(x) && x.v === 1 && x.owner === b.owner && x.issue === b.issue && x.sessionId === b.sessionId;
export class TeamSessionService {
    constructor({ bindings = [], dispatch, actor, now = Date.now, deadlineMs = 2000, maxAgeMs = 30000 } = {}) {
        this.bindings = bindings;
        this.dispatch = dispatch;
        this.actor = actor;
        this.now = now;
        this.deadlineMs = deadlineMs;
        this.maxAgeMs = maxAgeMs;
        this.call = this.call.bind(this);
        this.fresh = this.fresh.bind(this);
        this.state = this.state.bind(this);
        this.projectReceipt = this.projectReceipt.bind(this);
        this.access = this.access.bind(this);
        this.list = this.list.bind(this);
        this.send = this.send.bind(this);
        this.receipt = this.receipt.bind(this);
        if (!Array.isArray(this.bindings) || this.bindings.length > 16 || !validId(this.actor) || typeof this.now !== 'function' ||
            !Number.isInteger(this.deadlineMs) || this.deadlineMs < 1 || this.deadlineMs > 30000 ||
            !Number.isInteger(this.maxAgeMs) || this.maxAgeMs < 1 || this.maxAgeMs > 300000 ||
            (this.bindings.length && typeof this.dispatch !== 'function'))
            throw new TypeError('invalid_configuration');
        this.sources = new Map();
        for (const b of this.bindings) {
            if (!object(b) || Object.keys(b).sort().join(',') !== 'host,issue,owner,sessionId' ||
                ![b.owner, b.issue, b.sessionId].every(validId) || typeof b.host !== 'string' ||
                b.host.length > 253 || !/^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(b.host) || this.sources.has(b.sessionId))
                throw new TypeError('invalid_configuration');
            this.sources.set(b.sessionId, Object.freeze({ owner: b.owner, issue: b.issue, sessionId: b.sessionId, host: b.host }));
        }
        this.ambiguous = new Map();
        this.key = (b, id) => `${b.sessionId}/${id}`;
    }
    async call(b, operation, envelope) {
        let timer;
        try {
            return await Promise.race([
                Promise.resolve().then(() => this.dispatch(b, operation, Object.freeze(envelope))),
                new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('deadline')), this.deadlineMs); }),
            ]);
        }
        finally {
            clearTimeout(timer);
        }
    }
    fresh(x) {
        const t = this.now();
        return Number.isFinite(t) && isoTime(x) && Date.parse(x) <= t && t - Date.parse(x) <= this.maxAgeMs;
    }
    async state(b) {
        let s;
        try {
            s = await this.call(b, 'state', identity(b));
        }
        catch {
            return { available: false, reason: 'source_unavailable' };
        }
        if (!matches(s, b) || s.host !== b.host || !['idle', 'running', 'offline'].includes(s.activity) ||
            !Array.isArray(s.capabilities) || s.capabilities.length !== 3 ||
            !['send', 'receipt', 'state'].every(c => s.capabilities.includes(c)) ||
            s.delivery !== 'standing-delegation' || s.businessCompletion !== false)
            return { available: false, reason: 'invalid_source_state' };
        if (!this.fresh(s.observedAt))
            return { available: false, reason: 'source_not_current' };
        if (s.activity === 'offline')
            return { available: false, reason: 'source_offline' };
        return { available: true, ...identity(b), host: b.host, activity: s.activity,
            capabilities: ['send', 'receipt', 'state'], delivery: 'standing-delegation', businessCompletion: false, observedAt: s.observedAt };
    }
    projectReceipt(r, b, requestId, digest) {
        if (!matches(r, b) || r.requestId !== requestId || typeof r.digest !== 'string' ||
            !/^[a-f0-9]{64}$/.test(r.digest) || (digest && r.digest !== digest) ||
            !['queued', 'delivered', 'completed', 'unknown'].includes(r.state) ||
            r.businessCompletion !== false || !this.fresh(r.observedAt))
            return null;
        const out = { ...identity(b), requestId, digest: r.digest, state: r.state, businessCompletion: false, observedAt: r.observedAt };
        if (r.state !== 'completed') {
            if (['reply', 'replyText', 'replyEntryId', 'recordedAt'].some(k => r[k] !== undefined))
                return null;
            return out;
        }
        if (r.reply !== undefined) {
            if (!['answered', 'declined', 'blocked'].includes(r.reply))
                return null;
            out.reply = r.reply;
        }
        if (r.replyText !== undefined) {
            if (!out.reply || !textOK(r.replyText) || typeof r.replyEntryId !== 'string' || !/^[a-f0-9]{8}$/.test(r.replyEntryId) || !isoTime(r.recordedAt) ||
                Date.parse(r.recordedAt) > Date.parse(r.observedAt))
                return null;
            Object.assign(out, { replyText: r.replyText, replyEntryId: r.replyEntryId, recordedAt: r.recordedAt });
        }
        // Legacy metadata is retained, but never upgraded to an actual answer.
        out.verifiedReply = r.replyText !== undefined;
        return out;
    }
    access(who, sessionId) {
        if (who !== this.actor)
            return error(403, 'forbidden');
        if (!validId(sessionId))
            return error(400, 'invalid_session_id');
        if (!this.sources.has(sessionId))
            return error(404, 'unconfigured_session');
        return null;
    }
    async list(who) {
        if (who !== this.actor)
            return error(403, 'forbidden');
        const sessions = await Promise.all([...this.sources.values()].map(async (b) => ({ ...identity(b), host: b.host, ...await this.state(b) })));
        return result(200, { available: sessions.some(s => s.available), ...(!sessions.length ? { reason: 'no_connected_sessions' } : {}), sessions });
    }
    async send(who, sessionId, input) {
        const denied = this.access(who, sessionId);
        if (denied)
            return denied;
        if (!object(input) || Object.keys(input).sort().join(',') !== 'requestId,text' || !validId(input.requestId) || !textOK(input.text))
            return error(400, 'invalid_request');
        const b = this.sources.get(sessionId), envelope = { ...identity(b), requestId: input.requestId, text: input.text };
        envelope.digest = digestOf(envelope);
        const fence = this.ambiguous.get(this.key(b, input.requestId));
        if (fence)
            return error(409, fence === envelope.digest ? 'receipt_reconciliation_required' : 'request_conflict', { requestId: input.requestId, digest: fence, transmitted: false });
        if (this.ambiguous.size >= 256)
            return error(503, 'reconciliation_capacity', { transmitted: false });
        const s = await this.state(b);
        if (!s.available)
            return error(503, s.reason, { transmitted: false });
        // Recheck after asynchronous preflight: another call may have handed off.
        const concurrent = this.ambiguous.get(this.key(b, input.requestId));
        if (concurrent)
            return error(409, concurrent === envelope.digest ? 'receipt_reconciliation_required' : 'request_conflict', { requestId: input.requestId, digest: concurrent, transmitted: false });
        if (this.ambiguous.size >= 256)
            return error(503, 'reconciliation_capacity', { transmitted: false });
        // Install before handoff to also fence concurrent requests with this ID.
        this.ambiguous.set(this.key(b, input.requestId), envelope.digest);
        try {
            const r = this.projectReceipt(await this.call(b, 'send', envelope), b, input.requestId, envelope.digest);
            if (r && r.state !== 'unknown') {
                this.ambiguous.delete(this.key(b, input.requestId));
                return result(200, r);
            }
        }
        catch { /* Native execution may already have happened. Never retry. */ }
        return result(202, { ...identity(b), requestId: input.requestId, digest: envelope.digest, state: 'unknown', businessCompletion: false, transmitted: 'unknown', reconciliation: 'receipt' });
    }
    async receipt(who, sessionId, requestId) {
        const denied = this.access(who, sessionId);
        if (denied)
            return denied;
        if (!validId(requestId))
            return error(400, 'invalid_request_id');
        const b = this.sources.get(sessionId), s = await this.state(b);
        if (!s.available)
            return error(503, s.reason);
        try {
            const r = this.projectReceipt(await this.call(b, 'receipt', { ...identity(b), requestId }), b, requestId, this.ambiguous.get(this.key(b, requestId)));
            return r ? result(200, r) : error(503, 'invalid_source_receipt');
        }
        catch {
            return error(503, 'source_unavailable');
        }
    }
}
// Dispatch must authenticate the configured source and return decoded native JSON.
// A deadline bounds the consumer wait, not cancellation of an in-flight native send.
export function createPiPortalConsumer({ bindings = [], dispatch, actor, now = Date.now, deadlineMs = 2000, maxAgeMs = 30000 } = {}) {
    return new TeamSessionService(arguments[0]);
}
