/** Deterministic-first recovery. Host supplies registered functions and its existing bounded executor. */
import { createHash, randomUUID } from 'node:crypto';
const token = value => typeof value === 'string' && /^[-A-Za-z0-9._:@+]{1,120}$/.test(value);
const plain = (value, max = 180) => typeof value === 'string' && !!value.trim() && value.length <= max && !/[\x00-\x1f<>]/.test(value);
const canonical = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const hash = value => createHash('sha256').update(canonical(value)).digest('hex');
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const parse = value => value ? JSON.parse(value) : null, date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const copy = value => structuredClone(value), terminal = new Set(['external', 'human-auth', 'history-unrecoverable']);
export class PortalOperatorRecovery {
    constructor({ db, installationId, owners, readers = [], technicalActors = [], functions, invoke, notifyAssigned = null, remindAssigned = null, reconcileAdmission = null, onChanged = null, now = Date.now, minIntervalMs = 30000, maxBackoffMs = 86400000, reminderAfterMs = 900000, timeoutMs = 8000, maxFunctionsPerTick = 4 } = {}) {
        this.db = db;
        this.installationId = installationId;
        this.owners = owners;
        this.readers = readers;
        this.technicalActors = technicalActors;
        this.functions = functions;
        this.invoke = invoke;
        this.notifyAssigned = notifyAssigned;
        this.remindAssigned = remindAssigned;
        this.reconcileAdmission = reconcileAdmission;
        this.onChanged = onChanged;
        this.now = now;
        this.minIntervalMs = minIntervalMs;
        this.maxBackoffMs = maxBackoffMs;
        this.reminderAfterMs = reminderAfterMs;
        this.timeoutMs = timeoutMs;
        this.maxFunctionsPerTick = maxFunctionsPerTick;
        this.current = this.current.bind(this);
        this.audit = this.audit.bind(this);
        this.update = this.update.bind(this);
        this.ensureIncident = this.ensureIncident.bind(this);
        this.scope = this.scope.bind(this);
        this.checkProof = this.checkProof.bind(this);
        this.effectProof = this.effectProof.bind(this);
        this.bounded = this.bounded.bind(this);
        this.read = this.read.bind(this);
        this.requestReceipt = this.requestReceipt.bind(this);
        this.recordCheck = this.recordCheck.bind(this);
        this.escalate = this.escalate.bind(this);
        this.verifyRun = this.verifyRun.bind(this);
        this.reconcileRun = this.reconcileRun.bind(this);
        this.executeFunction = this.executeFunction.bind(this);
        this.performAction = this.performAction.bind(this);
        this.recordDenied = this.recordDenied.bind(this);
        this.action = this.action.bind(this);
        this.executeTick = this.executeTick.bind(this);
        this.tick = this.tick.bind(this);
        this.onNeedsOperator = this.onNeedsOperator.bind(this);
        this.performTickAction = this.performTickAction.bind(this);
        this.tickAction = this.tickAction.bind(this);
        this.currentRevision = this.currentRevision.bind(this);
        this.canResolveConnection = this.canResolveConnection.bind(this);
        if (!token(this.installationId) || !Array.isArray(this.owners) || !this.owners.length || !Array.isArray(this.readers) || !Array.isArray(this.technicalActors) || [...this.owners, ...this.readers, ...this.technicalActors].some(actor => !token(actor)) || !Array.isArray(this.functions) || this.functions.length > 100 || typeof this.invoke !== 'function' || [this.notifyAssigned, this.remindAssigned, this.reconcileAdmission, this.onChanged].some(callback => callback !== null && typeof callback !== 'function') || !Number.isInteger(this.minIntervalMs) || this.minIntervalMs < 30000 || !Number.isInteger(this.maxBackoffMs) || this.maxBackoffMs < this.minIntervalMs || this.maxBackoffMs > 604800000 || !Number.isInteger(this.reminderAfterMs) || this.reminderAfterMs < 300000 || !Number.isInteger(this.timeoutMs) || this.timeoutMs < 1 || this.timeoutMs > 30000 || !Number.isInteger(this.maxFunctionsPerTick) || this.maxFunctionsPerTick < 1 || this.maxFunctionsPerTick > 16)
            throw Error('Explicit bounded operator recovery configuration required');
        this.owners = [...this.owners];
        this.readers = [...this.readers];
        this.technicalActors = [...this.technicalActors];
        this.registry = new Map();
        this.pairs = new Set();
        this.inflight = new Map();
        this.ticking = null;
        this.actorTicks = new Map();
        for (const fn of this.functions) {
            const key = JSON.stringify([fn?.sourceId, fn?.optionId]);
            if (!fn || !token(fn.id) || this.registry.has(fn.id) || this.pairs.has(key) || !token(fn.sourceId) || !token(fn.optionId) || !token(fn.assignedActor) || !token(fn.capabilityVersion) || !plain(fn.label, 100) || !plain(fn.partnerLabel, 100) || fn.maxAgeMs !== undefined && (!Number.isInteger(fn.maxAgeMs) || fn.maxAgeMs < 1000 || fn.maxAgeMs > 86400000) || typeof fn.check !== 'function' || fn.repair && (fn.repair.kind !== 'safe-deterministic' || !token(fn.repair.effectId) || typeof fn.repair.run !== 'function' || typeof fn.verify !== 'function' || fn.repair.reconcile !== undefined && typeof fn.repair.reconcile !== 'function'))
                throw Error('Register one explicit scoped function and safe effect per approved source option');
            this.pairs.add(key);
            this.registry.set(fn.id, { ...fn, repair: fn.repair ? { ...fn.repair } : null });
        }
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_connection_operator_requests(installation_id TEXT NOT NULL,request_id TEXT NOT NULL,source_id TEXT NOT NULL,option_id TEXT NOT NULL,source_state TEXT NOT NULL,state TEXT NOT NULL,phase TEXT,reference TEXT,requested_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(installation_id,request_id));
 CREATE UNIQUE INDEX IF NOT EXISTS portal_connection_operator_active ON portal_connection_operator_requests(installation_id,source_id,option_id) WHERE state IN ('pending','accepted','uncertain','needs-human');
 CREATE TABLE IF NOT EXISTS portal_operator_recovery_state(installation_id TEXT PRIMARY KEY,revision INTEGER NOT NULL,state_json TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS portal_operator_recovery_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,PRIMARY KEY(installation_id,actor,request_id));
 CREATE TABLE IF NOT EXISTS portal_operator_recovery_runs(installation_id TEXT NOT NULL,function_id TEXT NOT NULL,incident_id TEXT NOT NULL,effect_id TEXT NOT NULL,run_id TEXT NOT NULL,assigned_actor TEXT NOT NULL,state TEXT NOT NULL,started_at TEXT NOT NULL,result_json TEXT,PRIMARY KEY(installation_id,function_id,incident_id,effect_id),UNIQUE(installation_id,run_id));
 CREATE TABLE IF NOT EXISTS portal_operator_recovery_ticks(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,state TEXT NOT NULL,function_ids_json TEXT NOT NULL,started_at TEXT NOT NULL,lease_until TEXT NOT NULL,finished_at TEXT,PRIMARY KEY(installation_id,actor,request_id));
 CREATE TABLE IF NOT EXISTS portal_operator_recovery_audit(installation_id TEXT NOT NULL,sequence INTEGER NOT NULL,function_id TEXT,actor TEXT,event TEXT NOT NULL,reference TEXT,recorded_at TEXT NOT NULL,details_json TEXT NOT NULL,PRIMARY KEY(installation_id,sequence));`);
        this.stamp = () => new Date(this.now()).toISOString();
        this.allRead = new Set([...this.owners, ...this.readers, ...this.technicalActors]);
        this.canRead = actor => this.allRead.has(actor) || [...this.registry.values()].some(fn => fn.assignedActor === actor);
        this.visible = (actor, fn) => this.allRead.has(actor) || fn.assignedActor === actor;
        this.canRun = (actor, fn) => this.owners.includes(actor) || fn.assignedActor === actor;
        this.authorize = actor => { if (!this.canRead(actor))
            fail(403, 'This recovery information is not available for this account.'); };
        this.initial = fn => ({ assignedActor: fn.assignedActor, version: fn.capabilityVersion, status: 'needs-checking', lastCheck: null, verifiedAt: null, incidentId: null, activeRun: null, busy: null, busyUntil: null, lastAttemptAt: null, attempts: 0, retryAt: null, blocker: null, notification: null });
        this.incident = (id) => id ? this.db.prepare('SELECT * FROM portal_connection_operator_requests WHERE installation_id=? AND request_id=?').get(this.installationId, id) : null;
        this.nextDue = attempts => new Date(this.now() + Math.min(this.maxBackoffMs, this.minIntervalMs * 2 ** Math.min(attempts, 12))).toISOString();
        this.checkRequest = this.requestReceipt;
    }
    current() { const row = this.db.prepare('SELECT * FROM portal_operator_recovery_state WHERE installation_id=?').get(this.installationId), state = parse(row?.state_json) ?? {}; for (const fn of this.registry.values()) {
        if (!state[fn.id])
            state[fn.id] = this.initial(fn);
        else if (state[fn.id].version !== fn.capabilityVersion && !state[fn.id].activeRun && !state[fn.id].busy)
            state[fn.id] = { ...state[fn.id], version: fn.capabilityVersion, status: 'needs-checking', blocker: null, retryAt: null, attempts: 0 };
    } return { revision: row?.revision ?? 0, state }; }
    audit(event, { functionId = null, actor = null, reference = null, ...details } = {}) { const sequence = this.db.prepare('SELECT COALESCE(MAX(sequence),0)+1 n FROM portal_operator_recovery_audit WHERE installation_id=?').get(this.installationId).n; this.db.prepare('INSERT INTO portal_operator_recovery_audit VALUES(?,?,?,?,?,?,?,?)').run(this.installationId, sequence, functionId, actor, event, reference, this.stamp(), JSON.stringify(details)); }
    update(event, change, metadata = {}) { this.db.exec('BEGIN IMMEDIATE'); try {
        const before = this.current();
        change(before.state);
        const revision = before.revision + 1;
        this.db.prepare('INSERT OR REPLACE INTO portal_operator_recovery_state VALUES(?,?,?)').run(this.installationId, revision, JSON.stringify(before.state));
        this.audit(event, metadata);
        this.db.exec('COMMIT');
        if (this.onChanged)
            try {
                const result = this.onChanged({ installationId: this.installationId, revision, kind: event, functionId: metadata.functionId ?? null });
                if (result?.catch)
                    void result.catch(() => { });
            }
            catch { }
        return revision;
    }
    catch (error) {
        if (this.db.isTransaction)
            this.db.exec('ROLLBACK');
        throw error;
    } }
    ensureIncident(fn, reasonCode, preferredId = null) { const old = this.db.prepare("SELECT * FROM portal_connection_operator_requests WHERE installation_id=? AND source_id=? AND option_id=? AND state IN ('pending','accepted','uncertain','needs-human') ORDER BY rowid DESC LIMIT 1").get(this.installationId, fn.sourceId, fn.optionId); if (old)
        return old.request_id; const requestId = preferredId ?? randomUUID(); if (!token(requestId))
        fail(400, 'Keep the original recovery reference.'); const existing = this.incident(requestId); if (existing) {
        if (existing.source_id !== fn.sourceId || existing.option_id !== fn.optionId)
            fail(403, 'This original recovery belongs to another connection.');
        return requestId;
    } this.db.prepare('INSERT INTO portal_connection_operator_requests VALUES(?,?,?,?,?,?,?,?,?,?)').run(this.installationId, requestId, fn.sourceId, fn.optionId, reasonCode, 'pending', null, null, this.stamp(), this.stamp()); return requestId; }
    scope(fn, reference) { return { installationId: this.installationId, functionId: fn.id, sourceId: fn.sourceId, optionId: fn.optionId, assignedActor: fn.assignedActor, requestId: reference }; }
    checkProof(fn, result, startedAt, { previousProofId = null } = {}) { const scoped = result && result.installationId === this.installationId && result.functionId === fn.id && result.sourceId === fn.sourceId && result.optionId === fn.optionId; return scoped && ['pass', 'fail', 'waiting', 'blocked', 'unknown'].includes(result.status) && date(result.checkedAt) && Date.parse(result.checkedAt) <= this.now() + 60000 && Date.parse(result.checkedAt) >= Date.parse(startedAt) - 1000 && token(result.proofId) && result.proofId !== previousProofId && token(result.reasonCode) ? { status: result.status, checkedAt: result.checkedAt, proofId: result.proofId, reasonCode: result.reasonCode, retryAt: date(result.retryAt) && Date.parse(result.retryAt) > this.now() ? result.retryAt : null, blocker: result.status === 'blocked' && terminal.has(result.blocker?.kind) && token(result.blocker.reference) ? { kind: result.blocker.kind, reference: result.blocker.reference } : null } : null; }
    effectProof(fn, result, run) { if (!result || result.installationId !== this.installationId || result.functionId !== fn.id || result.sourceId !== fn.sourceId || result.optionId !== fn.optionId || result.runId !== run.run_id || result.effectId !== run.effect_id || !['applied', 'no-change', 'not-started', 'uncertain', 'blocked'].includes(result.outcome) || !token(result.receiptId))
        return null; return { outcome: result.outcome, receiptId: result.receiptId, retryAt: date(result.retryAt) && Date.parse(result.retryAt) > this.now() ? result.retryAt : null, blocker: result.outcome === 'blocked' && terminal.has(result.blocker?.kind) && token(result.blocker.reference) ? { kind: result.blocker.kind, reference: result.blocker.reference } : null }; }
    async bounded(callback, input) { try {
        return await this.invoke(callback, copy(input), { timeoutMs: this.timeoutMs });
    }
    catch {
        return null;
    } }
    read(actor) { this.authorize(actor); const view = this.current(); return { schema: 'portal-operator-recovery.v1', installationId: this.installationId, revision: view.revision, saveScope: hash({ installationId: this.installationId, actor }), functions: [...this.registry.values()].filter(fn => this.visible(actor, fn)).map(fn => { const row = view.state[fn.id], request = this.incident(row.incidentId), active = this.inflight.has(fn.id), technical = this.technicalActors.includes(actor) || fn.assignedActor === actor, stale = row.status === 'healthy' && (!date(row.lastCheck?.checkedAt) || this.now() - Date.parse(row.lastCheck.checkedAt) > (fn.maxAgeMs ?? 300000)), businessStatus = active ? 'working' : row.blocker ? 'blocked' : row.busy || row.activeRun || stale ? 'needs-checking' : row.status; return { id: fn.id, label: fn.label, businessStatus, summary: ({ healthy: 'The original check passed.', working: 'The operating partner is checking this function.', waiting: 'This check is waiting until it may safely run again.', blocked: 'The operating partner has a recorded limitation to resolve.', 'needs-checking': 'The current result needs a confirmed check.', uncertain: 'An earlier repair result must be checked before anything is repeated.', repairing: 'A registered repair is being checked.' })[businessStatus] ?? 'The operating partner is investigating the result.', checkedAt: row.lastCheck?.checkedAt ?? null, verifiedAt: row.verifiedAt, canCheck: this.canRun(actor, fn), canRepair: this.canRun(actor, fn), assignedPartner: { label: fn.partnerLabel, receiptState: row.assignedActor !== fn.assignedActor ? 'not-requested' : row.notification?.state === 'accepted' && request?.state === 'accepted' ? request.phase === 'working' ? 'working' : 'accepted' : row.notification?.state === 'uncertain' || request?.state === 'uncertain' ? 'uncertain' : 'not-requested', requestedAt: row.assignedActor === fn.assignedActor && row.notification ? request?.requested_at ?? null : null }, retryAt: row.retryAt, blocker: row.blocker ? { kind: row.blocker.kind, message: row.blocker.kind === 'history-unrecoverable' ? 'The missing historical proof cannot currently be recovered. It has not been invented.' : row.blocker.kind === 'human-auth' ? 'A verified personal sign-in step is required. The operating partner retains the work.' : 'An external dependency is unavailable. The operating partner retains the work.' } : null, ...technical ? { technical: { sourceId: fn.sourceId, optionId: fn.optionId, assignedActor: fn.assignedActor, capabilityVersion: fn.capabilityVersion, reasonCode: row.lastCheck?.reasonCode ?? null, proofId: row.lastCheck?.proofId ?? null, incidentId: row.incidentId, activeRun: row.activeRun, notification: row.notification, blocker: row.blocker, audit: this.db.prepare('SELECT sequence,event,reference,recorded_at AS recordedAt,details_json AS details FROM portal_operator_recovery_audit WHERE installation_id=? AND function_id=? ORDER BY sequence DESC LIMIT 20').all(this.installationId, fn.id).map(event => ({ ...event, details: parse(event.details) })) } } : {} }; }) }; }
    requestReceipt(actor, requestId) { this.authorize(actor); if (!token(requestId))
        fail(400, 'Use the original recovery reference.'); const row = this.db.prepare('SELECT * FROM portal_operator_recovery_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId); if (!row)
        return null; const watch = this.db.prepare('SELECT state,started_at AS startedAt,finished_at AS finishedAt FROM portal_operator_recovery_ticks WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId); return { ...this.read(actor), appliedRevision: row.applied_revision, requestReceipt: { requestId, requestHash: row.payload_hash, appliedRevision: row.applied_revision }, effect: 'Original technical action admitted; its separate check result is shown above.', ...(watch ? { watch: { ...watch, scope: 'assigned-functions', bounded: true, maxFunctions: this.maxFunctionsPerTick } } : {}) }; }
    recordCheck(fn, proof, { busy = null, verification = false } = {}) { this.update('function-checked', state => { const row = state[fn.id]; row.busy = busy; row.attempts++; row.lastCheck = proof ?? { status: 'unknown', checkedAt: null, proofId: null, reasonCode: 'check-unconfirmed' }; row.status = proof?.status === 'pass' ? 'healthy' : proof?.status === 'waiting' || proof?.retryAt ? 'waiting' : proof?.status === 'blocked' && proof.blocker ? 'blocked' : 'needs-checking'; row.blocker = proof?.blocker ?? null; row.retryAt = proof?.retryAt ?? (row.status === 'blocked' ? null : this.nextDue(row.attempts)); if (proof?.status === 'pass') {
        row.verifiedAt = proof.checkedAt;
        row.attempts = 0;
        row.activeRun = null;
        row.blocker = null;
        if (row.incidentId)
            this.db.prepare("UPDATE portal_connection_operator_requests SET state='resolved',updated_at=? WHERE installation_id=? AND request_id=?").run(this.stamp(), this.installationId, row.incidentId);
    }
    else {
        row.incidentId = this.ensureIncident(fn, proof?.reasonCode ?? 'check-unconfirmed');
    } }, { functionId: fn.id, reference: proof?.proofId ?? null, verification, status: proof?.status ?? 'unknown' }); }
    async escalate(fn) {
        const row = this.current().state[fn.id];
        if (row.assignedActor !== fn.assignedActor) {
            this.update('original-assignment-unavailable', state => { state[fn.id].status = 'blocked'; state[fn.id].blocker = { kind: 'external', reference: row.incidentId ?? fn.id }; state[fn.id].retryAt = null; }, { functionId: fn.id, reference: row.incidentId });
            return;
        }
        if (!row.incidentId || row.status === 'healthy' || row.status === 'waiting' && row.retryAt && Date.parse(row.retryAt) > this.now())
            return;
        const request = this.incident(row.incidentId);
        let notification = row.notification;
        if (!notification && request && ['accepted', 'uncertain', 'needs-human'].includes(request.state)) {
            this.update('existing-admission-retained', state => { state[fn.id].notification = { state: 'uncertain', requestId: request.request_id, count: 0, reference: request.reference, nextDueAt: null }; }, { functionId: fn.id, reference: request.request_id });
            return;
        }
        if (notification?.state === 'uncertain' || notification?.state === 'pending')
            return;
        const reminding = notification?.state === 'accepted';
        if (reminding && (row.blocker || !this.remindAssigned || !date(notification.nextDueAt) || Date.parse(notification.nextDueAt) > this.now()))
            return;
        const callback = reminding ? this.remindAssigned : this.notifyAssigned;
        if (!callback)
            return;
        const count = (notification?.count ?? 0) + (reminding ? 1 : 0), originalId = reminding ? hash({ incidentId: row.incidentId, count }).slice(0, 48) : row.incidentId;
        this.update('operator-requested', state => { state[fn.id].notification = { state: 'pending', assignedActor: fn.assignedActor, requestId: originalId, count, reference: notification?.reference ?? request?.reference ?? null, nextDueAt: null }; }, { functionId: fn.id, reference: originalId, kind: reminding ? 'reminder' : 'initial' });
        const result = await this.bounded(callback, { ...this.scope(fn, row.incidentId), incidentId: row.incidentId, originalRequestId: originalId, kind: reminding ? 'reminder' : 'initial', retainedReference: notification?.reference ?? request?.reference ?? null, reasonCode: row.lastCheck?.reasonCode ?? 'check-unconfirmed' });
        this.update('operator-admission', state => { const info = state[fn.id].notification; if (info.requestId !== originalId)
            return; const matches = !result?.installationId || result.installationId === this.installationId; const accepted = matches && (!result?.assignedActor || result.assignedActor === fn.assignedActor) && result?.accepted === true && token(result.reference) && ['queued', 'working'].includes(result.phase ?? 'queued'), human = matches && result?.needsHuman === true && token(result.reference); info.state = human ? 'blocked' : accepted ? 'accepted' : 'uncertain'; info.reference = accepted || human ? result.reference : info.reference; if (human) {
            state[fn.id].status = 'blocked';
            state[fn.id].blocker = { kind: 'human-auth', reference: result.reference };
            state[fn.id].retryAt = null;
        } info.nextDueAt = accepted ? new Date(this.now() + Math.min(this.maxBackoffMs, this.reminderAfterMs * 2 ** Math.min(count, 8))).toISOString() : null; this.db.prepare("UPDATE portal_connection_operator_requests SET state=?,phase=?,reference=?,updated_at=? WHERE installation_id=? AND request_id=? AND state<>'resolved'").run(human ? 'needs-human' : accepted ? 'accepted' : 'uncertain', accepted ? result.phase ?? 'queued' : null, info.reference, this.stamp(), this.installationId, row.incidentId); }, { functionId: fn.id, reference: originalId, accepted: result?.accepted === true });
    }
    async verifyRun(fn, run) { const before = this.current().state[fn.id], at = this.stamp(), raw = await this.bounded(fn.verify, { ...this.scope(fn, run.run_id), phase: 'verify', fresh: true, originalCheck: before.lastCheck, runId: run.run_id, effectId: run.effect_id }), proof = this.checkProof(fn, raw, at, { previousProofId: before.lastCheck?.proofId }); this.recordCheck(fn, proof, { verification: true }); if (!proof || proof.status !== 'pass') {
        this.update('verification-not-passed', state => { state[fn.id].activeRun = null; }, { functionId: fn.id, reference: run.run_id });
        await this.escalate(fn);
    } }
    async reconcileRun(fn) { const row = this.current().state[fn.id], run = row.activeRun ? this.db.prepare('SELECT * FROM portal_operator_recovery_runs WHERE installation_id=? AND run_id=?').get(this.installationId, row.activeRun) : null; if (!run)
        return false; if (run.effect_id !== fn.repair?.effectId || run.assigned_actor !== fn.assignedActor) {
        this.update('original-binding-unavailable', state => { state[fn.id].status = 'blocked'; state[fn.id].blocker = { kind: 'external', reference: run.run_id }; state[fn.id].retryAt = null; }, { functionId: fn.id, reference: run.run_id });
        return false;
    } if (['applied', 'no-change'].includes(run.state)) {
        await this.verifyRun(fn, run);
        return true;
    } if (typeof fn.repair?.reconcile !== 'function')
        return false; const result = this.effectProof(fn, await this.bounded(fn.repair.reconcile, { ...this.scope(fn, run.run_id), phase: 'reconcile', runId: run.run_id, effectId: run.effect_id }), run); if (!result || result.outcome === 'uncertain')
        return false; this.update('repair-reconciled', state => { state[fn.id].busy = null; state[fn.id].activeRun = ['applied', 'no-change'].includes(result.outcome) ? run.run_id : null; state[fn.id].retryAt = result.retryAt ?? this.nextDue(state[fn.id].attempts); state[fn.id].blocker = result.blocker; state[fn.id].status = result.outcome === 'blocked' ? 'blocked' : 'needs-checking'; this.db.prepare('UPDATE portal_operator_recovery_runs SET state=?,result_json=? WHERE installation_id=? AND run_id=?').run(result.outcome, JSON.stringify(result), this.installationId, run.run_id); }, { functionId: fn.id, reference: run.run_id, outcome: result.outcome }); if (['applied', 'no-change'].includes(result.outcome))
        await this.verifyRun(fn, run); return true; }
    async executeFunction(fn, operation, reference) {
        if (operation === 'reconcile') {
            const active = this.current().state[fn.id].activeRun;
            if (active)
                await this.reconcileRun(fn);
            else {
                const checkedAt = this.stamp(), proof = this.checkProof(fn, await this.bounded(fn.check, { ...this.scope(fn, reference), phase: 'check', fresh: true }), checkedAt);
                this.recordCheck(fn, proof);
            }
            const row = this.current().state[fn.id];
            if (row.notification?.state === 'uncertain' && this.reconcileAdmission) {
                const original = row.notification;
                const result = await this.bounded(this.reconcileAdmission, { ...this.scope(fn, row.incidentId), originalRequestId: original.requestId, retainedReference: original.reference });
                if (result?.notStarted === true && token(result.reference)) {
                    this.update('operator-proved-not-started', state => { state[fn.id].notification = { ...original, state: 'not-started', reference: result.reference }; this.db.prepare("UPDATE portal_connection_operator_requests SET state='pending',phase=NULL,reference=?,updated_at=? WHERE installation_id=? AND request_id=? AND state<>'resolved'").run(result.reference, this.stamp(), this.installationId, row.incidentId); }, { functionId: fn.id, reference: original.requestId });
                }
                else if (result?.accepted === true && token(result.reference))
                    this.update('operator-reconciled', state => { state[fn.id].notification = { ...original, state: 'accepted', reference: result.reference, nextDueAt: new Date(this.now() + this.reminderAfterMs).toISOString() }; this.db.prepare("UPDATE portal_connection_operator_requests SET state='accepted',phase=?,reference=?,updated_at=? WHERE installation_id=? AND request_id=? AND state<>'resolved'").run(result.phase === 'working' ? 'working' : 'queued', result.reference, this.stamp(), this.installationId, row.incidentId); }, { functionId: fn.id, reference: original.requestId });
            }
            this.update('action-finished', state => { state[fn.id].busy = null; }, { functionId: fn.id, reference });
            return;
        }
        const existing = this.current().state[fn.id];
        if (existing.activeRun) {
            await this.reconcileRun(fn);
            this.update('action-finished', state => { state[fn.id].busy = null; }, { functionId: fn.id, reference });
            return;
        }
        const at = this.stamp(), proof = this.checkProof(fn, await this.bounded(fn.check, { ...this.scope(fn, reference), phase: 'check', fresh: true }), at);
        this.recordCheck(fn, proof, { busy: operation === 'repair' ? reference : null });
        if (proof?.status === 'pass') {
            this.update('action-finished', state => { state[fn.id].busy = null; }, { functionId: fn.id, reference });
            return;
        }
        const row = this.current().state[fn.id];
        if (operation !== 'repair' || !fn.repair || proof?.status !== 'fail' || row.status === 'waiting' || row.blocker) {
            this.update('action-finished', state => { state[fn.id].busy = null; }, { functionId: fn.id, reference });
            await this.escalate(fn);
            return;
        }
        let run = this.db.prepare('SELECT * FROM portal_operator_recovery_runs WHERE installation_id=? AND function_id=? AND incident_id=? AND effect_id=?').get(this.installationId, fn.id, row.incidentId, fn.repair.effectId);
        if (run && !['not-started'].includes(run.state)) {
            this.update('effect-not-repeated', state => { state[fn.id].busy = null; }, { functionId: fn.id, reference: run.run_id });
            await this.escalate(fn);
            return;
        }
        if (!run)
            run = { run_id: randomUUID(), effect_id: fn.repair.effectId, started_at: this.stamp() };
        this.update('repair-admitted', state => { state[fn.id].activeRun = run.run_id; state[fn.id].status = 'repairing'; this.db.prepare('INSERT OR REPLACE INTO portal_operator_recovery_runs VALUES(?,?,?,?,?,?,?,?,?)').run(this.installationId, fn.id, row.incidentId, run.effect_id, run.run_id, fn.assignedActor, 'admitted', run.started_at, null); }, { functionId: fn.id, reference: run.run_id, effectId: run.effect_id });
        const result = this.effectProof(fn, await this.bounded(fn.repair.run, { ...this.scope(fn, run.run_id), phase: 'repair', runId: run.run_id, effectId: run.effect_id }), run);
        this.update('repair-result', state => { const info = state[fn.id]; info.busy = null; info.activeRun = !result || ['uncertain', 'applied', 'no-change'].includes(result.outcome) ? run.run_id : null; info.status = result?.retryAt && result.outcome !== 'blocked' ? 'waiting' : !result || result.outcome === 'uncertain' ? 'uncertain' : result.outcome === 'blocked' ? 'blocked' : 'needs-checking'; info.blocker = result?.blocker ?? null; info.retryAt = result?.retryAt ?? this.nextDue(info.attempts); this.db.prepare('UPDATE portal_operator_recovery_runs SET state=?,result_json=? WHERE installation_id=? AND run_id=?').run(result?.outcome ?? 'uncertain', result ? JSON.stringify(result) : null, this.installationId, run.run_id); }, { functionId: fn.id, reference: run.run_id, outcome: result?.outcome ?? 'uncertain' });
        if (result && ['applied', 'no-change'].includes(result.outcome))
            await this.verifyRun(fn, run);
        else
            await this.escalate(fn);
    }
    async performAction(actor, expectedRevision, operation, functionId, requestId) {
        this.authorize(actor);
        const fn = this.registry.get(functionId);
        if (!fn || !this.visible(actor, fn) || !this.canRun(actor, fn))
            fail(403, 'This function is assigned to a different operating partner.');
        if (!['check', 'repair', 'reconcile'].includes(operation) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !token(requestId))
            fail(400, 'Use a registered function, saved version and original request reference.');
        const payloadHash = hash({ operation, functionId, expectedRevision });
        const prior = this.db.prepare('SELECT * FROM portal_operator_recovery_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId);
        if (prior) {
            if (prior.payload_hash !== payloadHash)
                fail(409, 'This original reference belongs to another technical action.');
            return { ...this.requestReceipt(actor, requestId), duplicate: true };
        }
        const before = this.current(), info = before.state[fn.id];
        if (before.revision !== expectedRevision)
            fail(409, 'The recovery record changed. Read it before starting another action.');
        if (this.inflight.has(fn.id) || info.busy && (operation !== 'reconcile' || info.busyUntil && Date.parse(info.busyUntil) > this.now()))
            fail(409, 'The original technical action still needs checking. It was not repeated.');
        if (info.retryAt && Date.parse(info.retryAt) > this.now())
            fail(429, 'This function is waiting until its next allowed check.');
        const appliedRevision = this.update('action-admitted', state => { const currentRevision = this.current().revision; if (currentRevision !== expectedRevision)
            fail(409, 'The recovery record changed. Read it before starting another action.'); state[fn.id].busy = requestId; state[fn.id].lastAttemptAt = this.stamp(); state[fn.id].busyUntil = new Date(this.now() + this.timeoutMs).toISOString(); state[fn.id].retryAt = new Date(this.now() + this.minIntervalMs).toISOString(); this.db.prepare('INSERT INTO portal_operator_recovery_requests VALUES(?,?,?,?,?)').run(this.installationId, actor, requestId, payloadHash, expectedRevision + 1); }, { functionId: fn.id, actor, reference: requestId, operation });
        const task = this.executeFunction(fn, operation, requestId).catch(() => { this.update('action-unconfirmed', state => { state[fn.id].busy = null; state[fn.id].status = 'uncertain'; state[fn.id].retryAt = this.nextDue(state[fn.id].attempts); }, { functionId: fn.id, reference: requestId }); }).finally(() => this.inflight.delete(fn.id));
        this.inflight.set(fn.id, task);
        await task;
        return { ...this.requestReceipt(actor, requestId), appliedRevision, duplicate: false };
    }
    recordDenied(actor, { operation = 'http', functionId = null, requestId = null, status = 403 } = {}) { this.audit('action-denied', { actor: this.canRead(actor) ? actor : null, functionId: this.registry.has(functionId) ? functionId : null, reference: token(requestId) ? requestId : null, operation: ['check', 'repair', 'reconcile', 'tick', 'http', 'inspect'].includes(operation) ? operation : 'http', status: [400, 403, 404, 405, 409, 413, 429, 500].includes(status) ? status : 500 }); }
    async action(actor, expectedRevision, operation, functionId, requestId) { try {
        return await this.performAction(actor, expectedRevision, operation, functionId, requestId);
    }
    catch (error) {
        this.recordDenied(actor, { operation, functionId, requestId, status: error.status ?? 500 });
        throw error;
    } }
    async executeTick(actor = null) { let inspected = 0; const start = this.current().state, queue = [...this.registry.values()].sort((a, b) => Date.parse(start[a.id].lastAttemptAt ?? '1970-01-01T00:00:00Z') - Date.parse(start[b.id].lastAttemptAt ?? '1970-01-01T00:00:00Z') || a.id.localeCompare(b.id)); for (const fn of queue) {
        if (actor !== null && fn.assignedActor !== actor)
            continue;
        if (inspected >= this.maxFunctionsPerTick)
            break;
        const state = this.current().state[fn.id];
        if (this.inflight.has(fn.id) || state.busyUntil && state.busy && Date.parse(state.busyUntil) > this.now() || state.blocker || state.retryAt && Date.parse(state.retryAt) > this.now())
            continue;
        inspected++;
        try {
            await this.action(fn.assignedActor, this.current().revision, state.activeRun || state.busy ? 'reconcile' : 'repair', fn.id, randomUUID());
        }
        catch (error) {
            if (![409, 429].includes(error.status))
                throw error;
        }
    } return { installationId: this.installationId, inspected, revision: this.current().revision }; }
    tick() { if (this.ticking)
        return this.ticking; this.ticking = this.executeTick().finally(() => this.ticking = null); return this.ticking; }
    async onNeedsOperator(request) { const fn = [...this.registry.values()].find(fn => fn.sourceId === request.sourceId && fn.optionId === request.optionId); if (request.installationId !== this.installationId || !fn || request.assignedActor !== fn.assignedActor || !token(request.requestId))
        fail(403, 'This original connection is not assigned to this recovery function.'); this.update('connection-incident-adopted', state => { state[fn.id].incidentId = this.ensureIncident(fn, request.state, request.requestId); }, { functionId: fn.id, reference: request.requestId }); const info = this.current().state[fn.id]; const adoptionId = 'adopt-' + hash(request.requestId).slice(0, 48), adopted = this.db.prepare('SELECT 1 FROM portal_operator_recovery_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, fn.assignedActor, adoptionId); if (!adopted && !info.busy && (!info.retryAt || Date.parse(info.retryAt) <= this.now()))
        await this.action(fn.assignedActor, this.current().revision, info.activeRun ? 'reconcile' : 'repair', fn.id, adoptionId); const row = this.incident(this.current().state[fn.id].incidentId); return row?.state === 'resolved' ? { resolved: true, reference: row.request_id } : row?.state === 'accepted' ? { accepted: true, reference: row.reference, phase: row.phase ?? 'queued' } : {}; }
    async performTickAction(actor, expectedRevision, requestId) {
        this.authorize(actor);
        const assigned = [...this.registry.values()].filter(fn => fn.assignedActor === actor);
        if (!assigned.length)
            fail(403, 'Only the assigned operating partner can run this watch.');
        if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !token(requestId))
            fail(400, 'Use the saved recovery version and original watch reference.');
        const payloadHash = hash({ operation: 'tick', expectedRevision }), prior = this.db.prepare('SELECT * FROM portal_operator_recovery_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId);
        if (prior) {
            if (prior.payload_hash !== payloadHash)
                fail(409, 'This original reference belongs to another action.');
            return { ...this.requestReceipt(actor, requestId), duplicate: true };
        }
        if (this.actorTicks.has(actor))
            fail(409, 'This operating partner already has a watch running. Its original result must be checked.');
        const admit = () => { const active = this.db.prepare("SELECT * FROM portal_operator_recovery_ticks WHERE installation_id=? AND actor=? AND state='admitted' ORDER BY started_at DESC LIMIT 1").get(this.installationId, actor), recent = this.db.prepare('SELECT started_at FROM portal_operator_recovery_ticks WHERE installation_id=? AND actor=? ORDER BY started_at DESC LIMIT 1').get(this.installationId, actor); if (active && Date.parse(active.lease_until) > this.now() || recent && this.now() - Date.parse(recent.started_at) < this.minIntervalMs)
            fail(429, 'This original watch is still within its allowed run time. It has not been duplicated.'); };
        admit();
        this.update('watch-admitted', () => { admit(); if (this.current().revision !== expectedRevision)
            fail(409, 'The recovery record changed. Read it before starting another watch.'); this.db.prepare('INSERT INTO portal_operator_recovery_requests VALUES(?,?,?,?,?)').run(this.installationId, actor, requestId, payloadHash, expectedRevision + 1); this.db.prepare('INSERT INTO portal_operator_recovery_ticks VALUES(?,?,?,?,?,?,?,?)').run(this.installationId, actor, requestId, 'admitted', JSON.stringify(assigned.map(fn => fn.id)), this.stamp(), new Date(this.now() + this.maxFunctionsPerTick * (this.timeoutMs * 5 + 1000)).toISOString(), null); }, { actor, reference: requestId });
        const task = this.executeTick(actor).then(result => { this.update('watch-finished', () => { this.db.prepare("UPDATE portal_operator_recovery_ticks SET state='finished',finished_at=? WHERE installation_id=? AND actor=? AND request_id=?").run(this.stamp(), this.installationId, actor, requestId); }, { actor, reference: requestId, inspected: result.inspected }); return result; }).catch(() => { this.update('watch-unconfirmed', () => { this.db.prepare("UPDATE portal_operator_recovery_ticks SET state='uncertain',finished_at=? WHERE installation_id=? AND actor=? AND request_id=?").run(this.stamp(), this.installationId, actor, requestId); }, { actor, reference: requestId }); }).finally(() => this.actorTicks.delete(actor));
        this.actorTicks.set(actor, task);
        await task;
        return { ...this.requestReceipt(actor, requestId), duplicate: false };
    }
    async tickAction(actor, expectedRevision, requestId) { try {
        return await this.performTickAction(actor, expectedRevision, requestId);
    }
    catch (error) {
        this.recordDenied(actor, { operation: 'tick', requestId, status: error.status ?? 500 });
        throw error;
    } }
    currentRevision(actor) { this.authorize(actor); return this.current().revision; }
    canResolveConnection({ installationId: requestedInstallation, sourceId, optionId }) { if (requestedInstallation !== this.installationId)
        return false; const fn = [...this.registry.values()].find(fn => fn.sourceId === sourceId && fn.optionId === optionId); if (!fn)
        return true; const row = this.current().state[fn.id]; return row.status === 'healthy' && !row.activeRun && !row.busy && row.lastCheck?.status === 'pass' && date(row.lastCheck.checkedAt) && this.now() - Date.parse(row.lastCheck.checkedAt) <= (fn.maxAgeMs ?? 300000); }
}
export function createPortalOperatorRecovery({ db, installationId, owners, readers = [], technicalActors = [], functions, invoke, notifyAssigned = null, remindAssigned = null, reconcileAdmission = null, onChanged = null, now = Date.now, minIntervalMs = 30000, maxBackoffMs = 86400000, reminderAfterMs = 900000, timeoutMs = 8000, maxFunctionsPerTick = 4 } = {}) {
    return new PortalOperatorRecovery(arguments[0]);
}
