import { randomUUID } from 'node:crypto';
const ACTIVE = ['queued', 'claimed', 'transmitting', 'outcome_unknown'];
const usable = text => typeof text === 'string' && text.trim().length > 0 && text.length <= 100000;
export class ChatRecovery {
    constructor({ db, lane, authorize, clock = Date.now, maxAgeMs = null, maxAttempts = 3, maxQueue = 128, maxDrain = 100, timeoutMs = 600000, nativeDispatch = null, nativeReply = null, maxConcurrent = 3 }) {
        this.db = db;
        this.lane = lane;
        this.authorize = authorize;
        this.clock = clock;
        this.maxAgeMs = maxAgeMs;
        this.maxAttempts = maxAttempts;
        this.maxQueue = maxQueue;
        this.maxDrain = maxDrain;
        this.timeoutMs = timeoutMs;
        this.nativeDispatch = nativeDispatch;
        this.nativeReply = nativeReply;
        this.maxConcurrent = maxConcurrent;
        this.project = this.project.bind(this);
        this.getState = this.getState.bind(this);
        this.enqueue = this.enqueue.bind(this);
        this.prune = this.prune.bind(this);
        this.claim = this.claim.bind(this);
        this.beginTransmission = this.beginTransmission.bind(this);
        this.release = this.release.bind(this);
        this.finish = this.finish.bind(this);
        this.cancel = this.cancel.bind(this);
        this.refreshAuthority = this.refreshAuthority.bind(this);
        this.startup = this.startup.bind(this);
        this.runDrain = this.runDrain.bind(this);
        this.pump = this.pump.bind(this);
        this.drain = this.drain.bind(this);
        this.close = this.close.bind(this);
        if (typeof this.lane !== 'string' || !/^agent:[a-zA-Z0-9_-]{1,64}:main$/.test(this.lane) ||
            typeof this.authorize !== 'function' || typeof this.clock !== 'function')
            throw Error('Invalid recovery configuration');
        if (this.maxAgeMs !== null && (!Number.isSafeInteger(this.maxAgeMs) || this.maxAgeMs < 1 || this.maxAgeMs > 86400000))
            throw Error('Invalid recovery bounds');
        for (const [value, ceiling] of [[this.maxConcurrent, 8], [this.maxAttempts, 100],
            [this.maxQueue, 1000], [this.maxDrain, 1000], [this.timeoutMs, 600000]]) {
            if (!Number.isSafeInteger(value) || value < 1 || value > ceiling)
                throw Error('Invalid recovery bounds');
        }
        if (this.nativeDispatch !== null && typeof this.nativeDispatch !== 'function')
            throw Error('Invalid native dispatch');
        if (this.nativeReply !== null && typeof this.nativeReply !== 'function')
            throw Error('Invalid native reply reader');
        // Refuse weak caller durability settings rather than silently accepting work.
        if (this.db.prepare('PRAGMA synchronous').get().synchronous < 2 ||
            this.db.prepare('PRAGMA foreign_keys').get().foreign_keys !== 1)
            throw Error('Recovery requires synchronous FULL or EXTRA and foreign_keys ON');
        this.db.exec(`CREATE TABLE IF NOT EXISTS chat_recovery (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    turn_id TEXT UNIQUE NOT NULL REFERENCES turns(id),
    owner TEXT NOT NULL, lane TEXT NOT NULL,
    execution_state TEXT NOT NULL CHECK(execution_state IN
      ('queued','claimed','transmitting','outcome_unknown','complete','cancelled','revoked','expired','exhausted')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
    claim_token TEXT, created_ms INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS chat_recovery_lane_order ON chat_recovery(lane,execution_state,seq);`);
        if (!this.db.prepare('PRAGMA table_info(chat_recovery)').all().some(c => c.name === 'blocked_by'))
            this.db.exec('ALTER TABLE chat_recovery ADD COLUMN blocked_by TEXT REFERENCES turns(id)');
        this.closed = false;
        this.stopping = false;
        this.draining = null;
        this.drainSession = null;
        this.ensureOpen = () => { if (this.closed)
            throw Error('Recovery closed'); };
        this.now = () => { const value = this.clock(); if (!Number.isSafeInteger(value) || value < 0)
            throw Error('Invalid clock'); return value; };
        this.tx = fn => {
            this.ensureOpen();
            this.db.exec('BEGIN IMMEDIATE');
            try {
                const result = fn();
                this.db.exec('COMMIT');
                return result;
            }
            catch (error) {
                this.db.exec('ROLLBACK');
                throw error;
            }
        };
        this.row = id => this.db.prepare(`SELECT r.*, t.conversation_id, t.request_id, t.input,
    t.status, t.output, t.created_at, c.owner AS current_owner
    FROM chat_recovery r JOIN turns t ON t.id=r.turn_id
    JOIN conversations c ON c.id=t.conversation_id WHERE r.turn_id=?`).get(id);
        this.permitted = r => r.owner === r.current_owner && this.authorize({
            owner: r.owner, conversationId: r.conversation_id, turnId: r.turn_id,
            requestId: r.request_id, input: r.input
        }) === true;
        this.view = r => r && ({ id: r.turn_id, conversationId: r.conversation_id,
            requestId: r.request_id, input: r.input, status: r.status, output: r.output,
            createdAt: r.created_at, executionState: r.execution_state,
            attempts: r.attempts, queuedAtMs: r.created_ms, blockedByOperation: r.blocked_by ?? null });
    }
    project(id, state, output = null, token = null) {
        this.db.prepare('UPDATE chat_recovery SET execution_state=?,claim_token=? WHERE turn_id=?').run(state, token, id);
        const status = state === 'complete' ? 'complete' : ['queued', 'claimed', 'transmitting'].includes(state) ? 'pending' : 'failed';
        this.db.prepare('UPDATE turns SET status=?,output=? WHERE id=?').run(status, output, id);
    }
    getState(id, owner, { reconcileNative = true } = {}) {
        this.ensureOpen();
        let r = this.row(id);
        if (reconcileNative && this.nativeReply && r?.owner === owner && r.current_owner === owner && r.execution_state === 'outcome_unknown' && (r.status !== 'complete' || !usable(r.output)) && !this.db.isTransaction && this.permitted(r)) {
            let output = null;
            try {
                output = this.nativeReply({ id: r.turn_id, owner: r.owner, conversationId: r.conversation_id, requestId: r.request_id, input: r.input }, this.lane);
            }
            catch { /* Missing native evidence retains uncertainty. */ }
            if (usable(output)) {
                this.tx(() => {
                    const current = this.row(id);
                    if (current?.execution_state === 'outcome_unknown' && current.owner === owner && current.current_owner === owner && current.input === r.input && current.request_id === r.request_id && current.conversation_id === r.conversation_id && this.permitted(current)) {
                        // Recover only the native reply. Keep the original uncertain-effect fence.
                        this.db.prepare("UPDATE turns SET output=?,status='complete' WHERE id=?").run(output, id);
                    }
                });
                r = this.row(id);
            }
        }
        if (r)
            return r.owner === owner && r.current_owner === owner ? this.view(r) : null;
        const legacy = this.db.prepare(`SELECT t.* FROM turns t JOIN conversations c ON c.id=t.conversation_id
      WHERE t.id=? AND c.owner=?`).get(id, owner);
        return legacy ? { id: legacy.id, conversationId: legacy.conversation_id,
            requestId: legacy.request_id, input: legacy.input, output: legacy.output,
            status: legacy.status, createdAt: legacy.created_at,
            executionState: legacy.status === 'complete' ? 'legacy_complete' : 'legacy_ambiguous' } : null;
    }
    enqueue({ id = randomUUID(), owner, conversationId, requestId, input, admission = () => { } }) {
        this.ensureOpen();
        if (this.stopping)
            throw Error('Recovery closing');
        if (![id, owner, conversationId, requestId].every(x => typeof x === 'string' && x.length > 0 && x.length <= 120) ||
            typeof input !== 'string' || !input.trim() || input.length > 10000 || typeof admission !== 'function')
            throw Error('Invalid turn');
        // Input must already use the bridge's canonical trimming rule. No payload copies.
        return this.tx(() => {
            const c = this.db.prepare('SELECT owner FROM conversations WHERE id=?').get(conversationId);
            if (!c || c.owner !== owner)
                throw Error('Conversation unavailable');
            const prior = this.db.prepare('SELECT id,input FROM turns WHERE conversation_id=? AND request_id=?').get(conversationId, requestId);
            if (prior) {
                if (prior.input !== input)
                    throw Error('Request conflict');
                const r = this.row(prior.id);
                if (r && (r.owner !== owner || r.lane !== this.lane))
                    throw Error('Request conflict');
                return { ...this.getState(prior.id, owner), accepted: false };
            }
            if (this.authorize({ owner, conversationId, turnId: id, requestId, input }) !== true)
                throw Error('Authority unavailable');
            if (this.db.prepare(`SELECT COUNT(*) AS n FROM chat_recovery WHERE lane=? AND blocked_by IS NULL
        AND execution_state IN ('queued','claimed','transmitting')`).get(this.lane).n >= this.maxQueue)
                throw Error('Queue full');
            const duplicateUnknown = this.db.prepare(`SELECT r.turn_id FROM chat_recovery r JOIN turns t ON t.id=r.turn_id
        WHERE r.lane=? AND r.owner=? AND r.execution_state='outcome_unknown' AND t.input=? ORDER BY r.seq LIMIT 1`).get(this.lane, owner, input);
            // Existing rate/turn caps belong here, synchronously, in this transaction.
            const decision = admission({ db: this.db, owner, conversationId, requestId, input });
            if (decision && typeof decision.then === 'function')
                throw Error('Admission must be synchronous');
            if (decision === false)
                throw Error('Admission denied');
            const time = this.now();
            this.db.prepare(`INSERT INTO turns(id,conversation_id,request_id,input,output,status,created_at)
        VALUES(?,?,?,?,NULL,'pending',?)`).run(id, conversationId, requestId, input, new Date(time).toISOString());
            this.db.prepare(`INSERT INTO chat_recovery(turn_id,owner,lane,execution_state,created_ms,blocked_by)
        VALUES(?,?,?,'queued',?,?)`).run(id, owner, this.lane, time, duplicateUnknown?.turn_id ?? null);
            return { ...this.view(this.row(id)), accepted: true };
        });
    }
    prune(time) {
        for (const r of this.db.prepare(`SELECT turn_id FROM chat_recovery WHERE lane=?
      AND execution_state IN ('queued','claimed') ORDER BY seq`).all(this.lane).map(r => this.row(r.turn_id))) {
            if (!this.permitted(r))
                this.project(r.turn_id, 'revoked');
            else if (time < r.created_ms || (this.maxAgeMs !== null && time - r.created_ms >= this.maxAgeMs))
                this.project(r.turn_id, 'expired');
            else if (r.execution_state === 'queued' && r.attempts >= this.maxAttempts)
                this.project(r.turn_id, 'exhausted');
        }
    }
    claim() {
        this.ensureOpen();
        if (this.stopping)
            throw Error('Recovery closing');
        return this.tx(() => {
            this.prune(this.now());
            if (this.db.prepare(`SELECT COUNT(*) n FROM chat_recovery WHERE lane=? AND execution_state IN ('claimed','transmitting')`).get(this.lane).n >= this.maxConcurrent)
                return null;
            for (let i = 0; i < this.maxQueue; i++) {
                const next = this.db.prepare(`SELECT r.turn_id,t.input,r.owner FROM chat_recovery r JOIN turns t ON t.id=r.turn_id
          WHERE r.lane=? AND r.execution_state='queued' AND r.blocked_by IS NULL AND NOT EXISTS (
            SELECT 1 FROM chat_recovery b JOIN turns bt ON bt.id=b.turn_id WHERE b.lane=r.lane
            AND bt.conversation_id=t.conversation_id AND b.execution_state IN ('claimed','transmitting'))
          ORDER BY r.seq LIMIT 1`).get(this.lane);
                if (!next)
                    return null;
                const uncertain = this.db.prepare(`SELECT r.turn_id FROM chat_recovery r JOIN turns t ON t.id=r.turn_id
          WHERE r.lane=? AND r.owner=? AND r.execution_state='outcome_unknown' AND t.input=? ORDER BY r.seq LIMIT 1`).get(this.lane, next.owner, next.input);
                if (uncertain) {
                    this.db.prepare('UPDATE chat_recovery SET blocked_by=? WHERE turn_id=?').run(uncertain.turn_id, next.turn_id);
                    continue;
                }
                const token = randomUUID();
                if (this.db.prepare(`UPDATE chat_recovery SET execution_state='claimed',attempts=attempts+1,claim_token=?
          WHERE turn_id=? AND execution_state='queued'`).run(token, next.turn_id).changes !== 1)
                    continue;
                return { ...this.view(this.row(next.turn_id)), token };
            }
            return null;
        });
    }
    beginTransmission(id, token) {
        return this.tx(() => {
            const r = this.row(id);
            if (!r || r.lane !== this.lane || r.execution_state !== 'claimed' || r.claim_token !== token)
                return false;
            const time = this.now();
            if (!this.permitted(r)) {
                this.project(id, 'revoked');
                return false;
            }
            if (time < r.created_ms || (this.maxAgeMs !== null && time - r.created_ms >= this.maxAgeMs)) {
                this.project(id, 'expired');
                return false;
            }
            this.project(id, 'transmitting', null, token);
            return true;
        });
    }
    release(id, token) {
        return this.tx(() => {
            const r = this.row(id);
            if (!r || r.lane !== this.lane || r.execution_state !== 'claimed' || r.claim_token !== token)
                return false;
            this.project(id, 'queued');
            this.db.prepare('UPDATE chat_recovery SET attempts=MAX(0,attempts-1) WHERE turn_id=?').run(id);
            return true;
        });
    }
    finish(id, token, output) {
        return this.tx(() => {
            const r = this.row(id);
            if (!r || r.lane !== this.lane || r.execution_state !== 'transmitting' || r.claim_token !== token)
                return false;
            // A callback error after dispatch is itself uncertainty, not a replay signal.
            let allowed = false;
            try {
                allowed = this.permitted(r);
            }
            catch { /* preserve uncertainty */ }
            this.project(id, allowed && usable(output) ? 'complete' : 'outcome_unknown', allowed && usable(output) ? output : null);
            return true;
        });
    }
    cancel(id, owner) {
        return this.tx(() => {
            const r = this.row(id);
            if (!r || r.lane !== this.lane || r.owner !== owner || r.current_owner !== owner || !ACTIVE.includes(r.execution_state))
                return false;
            this.project(id, ['transmitting', 'outcome_unknown'].includes(r.execution_state) ? 'outcome_unknown' : 'cancelled');
            return true;
        });
    }
    refreshAuthority() {
        return this.tx(() => {
            let changed = 0;
            for (const { turn_id } of this.db.prepare(`SELECT turn_id FROM chat_recovery WHERE lane=?
        AND execution_state IN ('queued','claimed','transmitting')`).all(this.lane)) {
                const r = this.row(turn_id);
                if (!this.permitted(r)) {
                    this.project(turn_id, r.execution_state === 'transmitting' ? 'outcome_unknown' : 'revoked');
                    changed++;
                }
            }
            return changed;
        });
    }
    startup({ exclusiveServiceStopped = false } = {}) {
        // Explicit caller contract, NOT a lease or evidence that another process died.
        if (exclusiveServiceStopped !== true)
            throw Error('Exclusive startup requires all prior dispatchers stopped');
        if (this.stopping || this.draining)
            throw Error('Cannot recover while this adapter is closing or draining');
        return this.tx(() => {
            for (const r of this.db.prepare(`SELECT turn_id,execution_state FROM chat_recovery WHERE lane=?
        AND execution_state IN ('claimed','transmitting')`).all(this.lane)) {
                this.project(r.turn_id, r.execution_state === 'claimed' ? 'queued' : 'outcome_unknown');
            }
            this.prune(this.now());
        });
    }
    async runDrain({ preflight, buildRequest, fetchImpl }, firstWork) {
        if (![preflight, buildRequest, fetchImpl].every(x => typeof x === 'function'))
            throw Error('Drain callbacks required');
        let completed = 0;
        for (let i = 0; i < 1 && !this.stopping; i++) {
            const work = firstWork;
            if (!work)
                return { reason: 'idle_or_blocked', completed };
            let request;
            try {
                if (await preflight(work) !== true) {
                    this.release(work.id, work.token);
                    return { reason: 'preflight_stopped', completed };
                }
                request = await buildRequest(work);
                if (!request || typeof request.url !== 'string' || !request.init || typeof request.init !== 'object')
                    throw Error('Invalid request');
            }
            catch (error) {
                this.release(work.id, work.token);
                throw error;
            }
            if (this.stopping) {
                this.release(work.id, work.token);
                return { reason: 'closed', completed };
            }
            if (!this.beginTransmission(work.id, work.token))
                return { reason: 'fenced', completed };
            // Exactly one fetch invocation, strictly after the durable marker.
            const controller = new AbortController();
            let timer, output = null;
            try {
                output = await Promise.race([
                    (async () => {
                        // Native execution owns its lifetime; caller loss never sends abort.
                        // The existing immutable turn ID is the native idempotency/run ID.
                        if (this.nativeDispatch) {
                            const original = this.row(work.id);
                            return await this.nativeDispatch({ ...work, owner: original.owner, conversationId: original.conversation_id, requestId: original.request_id }, request, this.lane);
                        }
                        const response = await fetchImpl(request.url, { ...request.init, signal: controller.signal });
                        if (!response.ok)
                            throw Error('Transport rejected');
                        const result = await response.json();
                        const text = result?.choices?.[0]?.message?.content;
                        if (!usable(text))
                            throw Error('Unusable response');
                        return text;
                    })(),
                    new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('Transport timeout')); }, this.timeoutMs); })
                ]);
            }
            catch { /* Every post-marker error is unknown, including HTTP 429/503. */ }
            finally {
                clearTimeout(timer);
            }
            // A failed durable write propagates; no repeated SQL mutation or fetch.
            this.finish(work.id, work.token, output);
            const state = this.row(work.id).execution_state;
            if (state === 'complete')
                completed++;
            return { reason: state, completed };
        }
        return { reason: this.stopping ? 'closed' : 'bounded', completed };
    }
    pump(s) {
        if (s.pumping)
            return;
        s.pumping = true;
        try {
            while (!s.blocked && !this.stopping && s.active < this.maxConcurrent && s.claimed < this.maxDrain) {
                const work = this.claim();
                if (!work)
                    break;
                s.claimed++;
                s.active++;
                this.runDrain(s.options, work).then(r => {
                    s.completed += r.completed;
                    s.reason = r.reason;
                    if (r.reason === 'preflight_stopped')
                        s.blocked = true;
                }, e => { s.error ??= e; s.blocked = true; }).finally(() => { s.active--; this.pump(s); });
            }
        }
        catch (e) {
            s.error ??= e;
            s.blocked = true;
        }
        s.pumping = false;
        if (s.active === 0) {
            this.draining = null;
            this.drainSession = null;
            if (s.error)
                s.reject(s.error);
            else
                s.resolve({ reason: s.claimed >= this.maxDrain ? 'bounded' : s.reason ?? 'idle_or_blocked', completed: s.completed });
        }
    }
    drain(options) {
        this.ensureOpen();
        if (this.stopping)
            throw Error('Recovery closing');
        if (![options?.preflight, options?.buildRequest, options?.fetchImpl].every(x => typeof x === 'function'))
            return Promise.reject(Error('Drain callbacks required'));
        if (!this.draining) {
            let resolve, reject;
            this.draining = new Promise((a, b) => { resolve = a; reject = b; });
            this.drainSession = { options, resolve, reject, active: 0, claimed: 0, completed: 0, blocked: false, pumping: false };
        }
        const promise = this.draining;
        // Fill vacant slots on every admission, not only after existing work finishes.
        this.pump(this.drainSession);
        return promise;
    }
    async close() {
        // Caller must bound preflight/buildRequest; no DB ownership transfer here.
        this.stopping = true;
        try {
            await this.draining;
        }
        finally {
            this.closed = true;
        }
    }
}
/** Additive execution metadata only. db is an existing caller-owned DatabaseSync.
 * authorize is synchronous, read-only, and returns exactly true for current authority.
 * lane and callbacks are trusted server configuration, never HTTP body fields.
 */
export function createChatRecovery({ db, lane, authorize, clock = Date.now, maxAgeMs = null, maxAttempts = 3, maxQueue = 128, maxDrain = 100, timeoutMs = 600000, nativeDispatch = null, nativeReply = null, maxConcurrent = 3 }) {
    return new ChatRecovery(arguments[0]);
}
