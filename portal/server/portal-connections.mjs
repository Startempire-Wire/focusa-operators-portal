import { createHash, randomUUID } from 'node:crypto';
import { BUSINESS_WIDGETS, widgetDefinition } from '../shared/business-widgets.mjs';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9._:@]{1,120}$/.test(v);
const text = (v, max = 180) => typeof v === 'string' && !!v.trim() && v.length <= max && !/[\x00-\x1f<>]/.test(v);
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(k => keys.includes(k));
const canonical = v => JSON.stringify(v, (_k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x), hash = v => createHash('sha256').update(canonical(v)).digest('hex');
const seconds = [30, 60, 120, 300, 900], badStates = ['not-checked', 'not-setup', 'failed', 'stale', 'waiting'];
export class PortalConnections {
    constructor({ db, installationId, owners, readers = [], approvedSources = [], defaults = [], agentBindings = {}, checkSource = null, onNeedsOperator = null, onChanged = null, canResolveOperator = null, probeTimeoutMs = 8000, now = Date.now }) {
        this.db = db;
        this.installationId = installationId;
        this.owners = owners;
        this.readers = readers;
        this.approvedSources = approvedSources;
        this.defaults = defaults;
        this.agentBindings = agentBindings;
        this.checkSource = checkSource;
        this.onNeedsOperator = onNeedsOperator;
        this.onChanged = onChanged;
        this.canResolveOperator = canResolveOperator;
        this.probeTimeoutMs = probeTimeoutMs;
        this.now = now;
        this.validateSelection = this.validateSelection.bind(this);
        this.connectionState = this.connectionState.bind(this);
        this.selectionVisible = this.selectionVisible.bind(this);
        this.read = this.read.bind(this);
        this.checkRequest = this.checkRequest.bind(this);
        this.save = this.save.bind(this);
        this.check = this.check.bind(this);
        this.supervise = this.supervise.bind(this);
        this.reconcileOperator = this.reconcileOperator.bind(this);
        this.effectiveSelections = this.effectiveSelections.bind(this);
        if (!token(this.installationId) || !Array.isArray(this.owners) || !this.owners.length || !Array.isArray(this.readers) || [...this.owners, ...this.readers].some(v => !token(v)) || !Array.isArray(this.approvedSources) || this.approvedSources.length > 48 || !Number.isInteger(this.probeTimeoutMs) || this.probeTimeoutMs < 1 || this.probeTimeoutMs > 30000 || this.checkSource !== null && typeof this.checkSource !== 'function' || this.onNeedsOperator !== null && typeof this.onNeedsOperator !== 'function' || this.onChanged !== null && typeof this.onChanged !== 'function' || this.canResolveOperator !== null && typeof this.canResolveOperator !== 'function')
            throw Error('Explicit bounded connection bindings required');
        this.owners = [...this.owners];
        this.readers = [...this.readers];
        this.sources = structuredClone(this.approvedSources);
        this.agents = structuredClone(this.agentBindings);
        this.seen = new Set();
        for (const source of this.sources) {
            if (!exact(source, ['id', 'label', 'description', 'cardTypes', 'options', 'setupLink', 'maxAgeSeconds']) || !token(source.id) || this.seen.has(source.id) || !text(source.label) || source.description !== undefined && !text(source.description, 500) || !Array.isArray(source.cardTypes) || !source.cardTypes.length || source.cardTypes.some(id => !widgetDefinition(id)) || new Set(source.cardTypes).size !== source.cardTypes.length || !Array.isArray(source.options) || !source.options.length || source.options.length > 32 || source.options.some(o => !exact(o, ['id', 'label']) || !token(o.id) || !text(o.label)) || new Set(source.options.map(o => o.id)).size !== source.options.length || source.maxAgeSeconds !== undefined && (!Number.isInteger(source.maxAgeSeconds) || source.maxAgeSeconds < 30 || source.maxAgeSeconds > 86400))
                throw Error('Invalid approved connection catalog');
            this.seen.add(source.id);
            if (source.setupLink !== undefined) {
                let url;
                try {
                    url = new URL(source.setupLink, 'https://approved.local');
                }
                catch {
                    throw Error('Invalid approved setup link');
                }
                if (!text(source.setupLink, 500) || url.protocol !== 'https:' || url.username || url.password || url.hash || url.search || source.setupLink.startsWith('//'))
                    throw Error('Use an approved stable setup link without credentials or codes');
            }
        }
        for (const [sourceId, binding] of Object.entries(this.agents)) {
            const source = this.sources.find(s => s.id === sourceId);
            if (!source || !exact(binding, ['actor', 'label', 'canConfigure', 'cardTypes', 'optionIds']) || !token(binding.actor) || !text(binding.label) || typeof binding.canConfigure !== 'boolean' || !Array.isArray(binding.cardTypes) || !binding.cardTypes.length || binding.cardTypes.some(id => !source.cardTypes.includes(id)) || !Array.isArray(binding.optionIds) || !binding.optionIds.length || binding.optionIds.some(id => !source.options.some(o => o.id === id)))
                throw Error('Invalid assigned operating-partner binding');
        }
        this.full = new Set([...this.owners, ...this.readers]);
        this.assignedSources = actor => this.sources.filter(s => this.agents[s.id]?.actor === actor);
        this.canRead = actor => this.full.has(actor) || this.assignedSources(actor).length > 0;
        this.authorize = actor => { if (!this.canRead(actor))
            fail(403, 'These business connections are not available for this account.'); };
        this.canSeeSource = (actor, id) => this.full.has(actor) || this.agents[id]?.actor === actor;
        this.canEdit = (actor, selection, current) => { if (this.owners.includes(actor))
            return true; const old = current?.sourceId ? this.agents[current.sourceId] : null; if (current?.sourceId && (!old || old.actor !== actor || !old.canConfigure || !old.cardTypes.includes(current.typeId) || !old.optionIds.includes(current.optionId)))
            return false; const binding = this.agents[selection.sourceId ?? current?.sourceId]; return !!binding && binding.actor === actor && binding.canConfigure && binding.cardTypes.includes(selection.typeId) && (selection.sourceId === null || binding.optionIds.includes(selection.optionId)); };
        this.emit = (kind, details = {}) => { if (this.onChanged)
            try {
                const result = this.onChanged({ installationId: this.installationId, kind, ...details });
                if (result && typeof result.catch === 'function')
                    void result.catch(() => { });
            }
            catch { } };
        this.stamp = () => { const n = this.now(); if (!Number.isSafeInteger(n) || n < 0)
            throw Error('Invalid connection clock'); return new Date(n).toISOString(); };
        if (!Array.isArray(this.defaults) || this.defaults.length > 24 || new Set(this.defaults.map(s => s.typeId)).size !== this.defaults.length)
            throw Error('Invalid protected connection defaults');
        this.initial = BUSINESS_WIDGETS.map(d => ({ typeId: d.id, sourceId: null, optionId: null, enabled: false, refreshSeconds: 60 }));
        for (const value of this.defaults) {
            const valid = this.validateSelection(value);
            this.initial[this.initial.findIndex(s => s.typeId === valid.typeId)] = valid;
        }
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_connections_revisions(installation_id TEXT NOT NULL,revision INTEGER NOT NULL,bindings_json TEXT NOT NULL,actor TEXT NOT NULL,saved_at TEXT NOT NULL,PRIMARY KEY(installation_id,revision));
 CREATE TABLE IF NOT EXISTS portal_connections_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,PRIMARY KEY(installation_id,actor,request_id));
 CREATE TABLE IF NOT EXISTS portal_connection_checks(installation_id TEXT NOT NULL,source_id TEXT NOT NULL,option_id TEXT NOT NULL,status TEXT NOT NULL,checked_at TEXT NOT NULL,retry_at TEXT,attempted_at TEXT NOT NULL,PRIMARY KEY(installation_id,source_id,option_id));
 CREATE TABLE IF NOT EXISTS portal_connection_check_history(installation_id TEXT NOT NULL,sequence INTEGER PRIMARY KEY AUTOINCREMENT,source_id TEXT NOT NULL,option_id TEXT NOT NULL,status TEXT NOT NULL,checked_at TEXT NOT NULL,attempted_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS portal_connection_operator_requests(installation_id TEXT NOT NULL,request_id TEXT NOT NULL,source_id TEXT NOT NULL,option_id TEXT NOT NULL,source_state TEXT NOT NULL,state TEXT NOT NULL,phase TEXT,reference TEXT,requested_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(installation_id,request_id));`);
        this.current = () => { const row = this.db.prepare('SELECT * FROM portal_connections_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 1').get(this.installationId); return { revision: row?.revision ?? 0, bindings: row ? JSON.parse(row.bindings_json) : structuredClone(this.initial) }; };
        this.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS portal_connection_operator_active ON portal_connection_operator_requests(installation_id,source_id,option_id) WHERE state IN ('pending','accepted','uncertain','needs-human')");
        this.operatorFor = (sourceId, optionId) => this.db.prepare('SELECT * FROM portal_connection_operator_requests WHERE installation_id=? AND source_id=? AND option_id=? ORDER BY rowid DESC LIMIT 1').get(this.installationId, sourceId, optionId);
        this.requestRow = (actor, id) => this.db.prepare('SELECT * FROM portal_connections_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, id);
        this.receipt = (actor, id, row, duplicate) => ({ ...this.read(actor), appliedRevision: row.applied_revision, duplicate, requestReceipt: { requestId: id, requestHash: row.payload_hash, appliedRevision: row.applied_revision } });
        this.pendingCheck = null;
        this.checking = new Map();
        this.operatorCalls = new Map();
    }
    validateSelection(value) { if (!exact(value, ['typeId', 'sourceId', 'optionId', 'enabled', 'refreshSeconds']) || !widgetDefinition(value.typeId) || typeof value.enabled !== 'boolean' || !seconds.includes(value.refreshSeconds))
        fail(400, 'Choose an approved card, business source and refresh setting.'); if (value.sourceId === null) {
        if (value.optionId !== null || value.enabled)
            fail(400, 'Choose a source before using its records on a card.');
    }
    else {
        const source = this.sources.find(s => s.id === value.sourceId);
        if (!source || !source.cardTypes.includes(value.typeId) || !source.options.some(o => o.id === value.optionId))
            fail(400, 'Only approved business sources and options can be selected here.');
    } return structuredClone(value); }
    connectionState(selection) { if (!selection.sourceId)
        return { status: 'not-setup', checkedAt: null, message: 'No business source is selected yet.' }; if (!selection.enabled)
        return { status: 'disabled', checkedAt: null, message: 'This source is not used on the card. Its underlying business jobs are unchanged.' }; const source = this.sources.find(s => s.id === selection.sourceId); if (!source || !source.options.some(o => o.id === selection.optionId))
        return { status: 'not-setup', checkedAt: null, message: 'The previously selected source needs its approved business setup reviewed.' }; const check = this.db.prepare('SELECT * FROM portal_connection_checks WHERE installation_id=? AND source_id=? AND option_id=?').get(this.installationId, selection.sourceId, selection.optionId); if (!check)
        return { status: 'not-checked', checkedAt: null, message: 'The selected business source has not been checked yet.' }; const status = check.status === 'connected' && this.now() - Date.parse(check.checked_at) > (source.maxAgeSeconds ?? 300) * 1000 ? 'stale' : check.status; return { status, checkedAt: check.checked_at, retryAt: check.retry_at, message: ({ connected: 'The approved connection answered. Each card keeps its own source checks.', stale: 'This connection needs a fresh check.', failed: 'The connection check did not finish successfully.', 'not-setup': 'This approved source needs its sign-in or setup checked.', waiting: 'The approved source has asked us to wait before checking again.' })[status] }; }
    selectionVisible(actor, selection) { return this.full.has(actor) || this.assignedSources(actor).some(s => this.agents[s.id].cardTypes.includes(selection.typeId) && (!selection.sourceId || selection.sourceId === s.id && this.agents[s.id].optionIds.includes(selection.optionId))); }
    read(actor) { this.authorize(actor); const board = this.current(); return { schema: 'portal-connections.v1', installationId: this.installationId, saveScope: hash({ installationId: this.installationId, actor }), revision: board.revision, canEdit: this.owners.includes(actor) || this.assignedSources(actor).some(s => this.agents[s.id].canConfigure), refreshChoices: seconds, bindings: board.bindings.filter(s => this.selectionVisible(actor, s)).map(selection => { const state = this.connectionState(selection), operator = selection.sourceId ? this.operatorFor(selection.sourceId, selection.optionId) : null, binding = this.agents[selection.sourceId]; return { ...selection, ...state, canEdit: this.owners.includes(actor) || (selection.sourceId ? !!binding && binding.actor === actor && binding.canConfigure && binding.cardTypes.includes(selection.typeId) && binding.optionIds.includes(selection.optionId) : this.assignedSources(actor).some(source => this.agents[source.id].canConfigure && this.agents[source.id].cardTypes.includes(selection.typeId))), assignedPartner: binding?.optionIds.includes(selection.optionId) && binding?.cardTypes.includes(selection.typeId) ? binding.label : null, operator: operator ? { requestId: operator.request_id, state: operator.state, phase: operator.phase, requestedAt: operator.requested_at, updatedAt: operator.updated_at } : null }; }), catalog: this.sources.filter(s => this.canSeeSource(actor, s.id)).map(s => ({ ...s, cardTypes: s.cardTypes.filter(id => this.full.has(actor) || this.agents[s.id].cardTypes.includes(id)), options: s.options.filter(o => this.full.has(actor) || this.agents[s.id].optionIds.includes(o.id)), assignedPartner: this.agents[s.id]?.label ?? null, canConfigure: this.owners.includes(actor) || this.agents[s.id]?.actor === actor && this.agents[s.id].canConfigure === true })), checkedAt: this.stamp() }; }
    checkRequest(actor, id) { this.authorize(actor); if (!token(id))
        fail(400, 'Use the original settings reference.'); const row = this.requestRow(actor, id); return row ? this.receipt(actor, id, row, true) : null; }
    save(actor, expectedRevision, value, requestId) { this.authorize(actor); if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !token(requestId))
        fail(400, 'Keep the original save reference and current saved version.'); const payloadHash = hash({ operation: 'save', expectedRevision, selection: value }); this.db.exec('BEGIN IMMEDIATE'); try {
        const prior = this.requestRow(actor, requestId);
        if (prior) {
            if (prior.payload_hash !== payloadHash)
                fail(409, 'This original reference belongs to a different change.');
            this.db.exec('COMMIT');
            return this.receipt(actor, requestId, prior, true);
        }
        const selection = this.validateSelection(value), before = this.current(), old = before.bindings.find(s => s.typeId === selection.typeId);
        if (!this.canEdit(actor, selection, old))
            fail(403, 'Only the owner or the assigned operating partner may change this approved connection.');
        if (before.revision !== expectedRevision)
            fail(409, 'The saved connections changed. Reload them before saving your draft.');
        const next = before.bindings.map(s => s.typeId === selection.typeId ? selection : s), revision = before.revision + 1;
        this.db.prepare('INSERT INTO portal_connections_revisions VALUES(?,?,?,?,?)').run(this.installationId, revision, JSON.stringify(next), actor, this.stamp());
        this.db.prepare('INSERT INTO portal_connections_requests VALUES(?,?,?,?,?)').run(this.installationId, actor, requestId, payloadHash, revision);
        this.db.exec('COMMIT');
        this.emit('portal-connections-saved', { revision, typeId: selection.typeId });
        return this.receipt(actor, requestId, { payload_hash: payloadHash, applied_revision: revision }, false);
    }
    catch (e) {
        if (this.db.isTransaction)
            this.db.exec('ROLLBACK');
        throw e;
    } }
    async check(actor, sourceId, optionId) {
        this.authorize(actor);
        const source = this.sources.find(s => s.id === sourceId);
        if (!source || !this.canSeeSource(actor, sourceId) || !source.options.some(o => o.id === optionId) || !this.full.has(actor) && !this.agents[sourceId].optionIds.includes(optionId))
            fail(403, 'That source is not assigned to this account.');
        const key = sourceId + ':' + optionId;
        if (this.checking.has(key)) {
            const result = await this.checking.get(key).view;
            return { ...this.read(actor), check: result };
        }
        if (this.pendingCheck)
            fail(429, 'Another approved connection check is still running.');
        const previous = this.db.prepare('SELECT * FROM portal_connection_checks WHERE installation_id=? AND source_id=? AND option_id=?').get(this.installationId, sourceId, optionId);
        if (previous && (this.now() - Date.parse(previous.attempted_at) < 30000 || previous.retry_at && Date.parse(previous.retry_at) > this.now()))
            return { ...this.read(actor), check: { sourceId, optionId, status: previous.status, checkedAt: previous.checked_at, retryAt: previous.retry_at, cached: true } };
        if (!this.checkSource)
            fail(503, 'The approved connection checker is not attached yet.');
        const attempt = { view: null };
        let timer;
        const raw = Promise.resolve().then(() => this.checkSource({ installationId: this.installationId, sourceId, optionId, cardTypes: source.cardTypes.filter(id => this.full.has(actor) || this.agents[sourceId].cardTypes.includes(id)), signal: AbortSignal.timeout(this.probeTimeoutMs) }));
        this.pendingCheck = key;
        this.checking.set(key, attempt);
        attempt.view = Promise.race([raw, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('bounded check timeout')), this.probeTimeoutMs); })]).then(result => { if (!result || result.installationId !== this.installationId || result.sourceId !== sourceId || result.optionId !== optionId || !['connected', 'not-setup', 'failed', 'stale', 'waiting'].includes(result.status) || typeof result.checkedAt !== 'string' || !Number.isFinite(Date.parse(result.checkedAt)) || Date.parse(result.checkedAt) > this.now() + 60000)
            throw Error('Invalid approved check result'); return { status: result.status, checkedAt: result.checkedAt, retryAt: typeof result.retryAt === 'string' && Number.isFinite(Date.parse(result.retryAt)) && Date.parse(result.retryAt) > this.now() ? result.retryAt : null }; }).catch(() => ({ status: 'failed', checkedAt: this.stamp(), retryAt: null })).then(result => { this.db.prepare('INSERT OR REPLACE INTO portal_connection_checks VALUES(?,?,?,?,?,?,?)').run(this.installationId, sourceId, optionId, result.status, result.checkedAt, result.retryAt, this.stamp()); this.db.prepare('INSERT INTO portal_connection_check_history(installation_id,source_id,option_id,status,checked_at,attempted_at) VALUES(?,?,?,?,?,?)').run(this.installationId, sourceId, optionId, result.status, result.checkedAt, this.stamp()); let mayResolve = this.canResolveOperator === null; if (this.canResolveOperator)
            try {
                mayResolve = this.canResolveOperator({ installationId: this.installationId, sourceId, optionId }) === true;
            }
            catch { } if (result.status === 'connected' && mayResolve)
            this.db.prepare("UPDATE portal_connection_operator_requests SET state='resolved',updated_at=? WHERE installation_id=? AND source_id=? AND option_id=? AND state IN ('pending','accepted','uncertain','needs-human')").run(this.stamp(), this.installationId, sourceId, optionId); this.emit('portal-connection-checked', { sourceId, optionId, status: result.status }); return { sourceId, optionId, ...result, cached: false }; }).finally(() => clearTimeout(timer));
        void raw.then(() => attempt.view, () => attempt.view).finally(() => { this.checking.delete(key); if (this.pendingCheck === key)
            this.pendingCheck = null; });
        const result = await attempt.view;
        return { ...this.read(actor), check: result };
    }
    async supervise() {
        if (!this.onNeedsOperator)
            return;
        const intentions = this.current().bindings.filter(s => s.enabled && s.sourceId && this.agents[s.sourceId]?.optionIds.includes(s.optionId) && this.agents[s.sourceId]?.cardTypes.includes(s.typeId)), unique = new Map(intentions.map(s => [s.sourceId + ':' + s.optionId, s])), tasks = [];
        for (const [key, selection] of unique) {
            const info = this.connectionState(selection), status = info.status;
            if (!badStates.includes(status) || status === 'waiting' && info.retryAt && Date.parse(info.retryAt) > this.now() || this.operatorCalls.has(key))
                continue;
            const id = randomUUID(), at = this.stamp();
            this.db.exec('BEGIN IMMEDIATE');
            try {
                const previous = this.operatorFor(selection.sourceId, selection.optionId);
                if (previous && ['pending', 'accepted', 'uncertain', 'needs-human'].includes(previous.state)) {
                    this.db.exec('COMMIT');
                    continue;
                }
                this.db.prepare('INSERT INTO portal_connection_operator_requests VALUES(?,?,?,?,?,?,?,?,?,?)').run(this.installationId, id, selection.sourceId, selection.optionId, status, 'pending', null, null, at, at);
                this.db.exec('COMMIT');
            }
            catch (e) {
                if (this.db.isTransaction)
                    this.db.exec('ROLLBACK');
                throw e;
            }
            const task = Promise.resolve().then(() => this.onNeedsOperator({ installationId: this.installationId, sourceId: selection.sourceId, optionId: selection.optionId, cardTypes: intentions.filter(s => s.sourceId === selection.sourceId && s.optionId === selection.optionId).map(s => s.typeId), state: status, requestId: id, assignedActor: this.agents[selection.sourceId].actor })).then(result => {
                if (result?.accepted === true && token(result.reference) && ['queued', 'working'].includes(result.phase ?? 'queued'))
                    this.db.prepare("UPDATE portal_connection_operator_requests SET state='accepted',phase=?,reference=?,updated_at=? WHERE installation_id=? AND request_id=? AND state IN ('pending','uncertain')").run(result.phase ?? 'queued', result.reference, this.stamp(), this.installationId, id);
                else if (result?.needsHuman === true && token(result.reference))
                    this.db.prepare("UPDATE portal_connection_operator_requests SET state='needs-human',reference=?,updated_at=? WHERE installation_id=? AND request_id=? AND state IN ('pending','uncertain')").run(result.reference, this.stamp(), this.installationId, id);
                else
                    this.db.prepare("UPDATE portal_connection_operator_requests SET state='uncertain',updated_at=? WHERE installation_id=? AND request_id=? AND state='pending'").run(this.stamp(), this.installationId, id);
                this.emit('portal-connection-operator', { requestId: id, sourceId: selection.sourceId, optionId: selection.optionId });
            }).catch(() => this.db.prepare("UPDATE portal_connection_operator_requests SET state='uncertain',updated_at=? WHERE installation_id=? AND request_id=? AND state='pending'").run(this.stamp(), this.installationId, id)).finally(() => this.operatorCalls.delete(key));
            this.operatorCalls.set(key, task);
            tasks.push(task);
        }
        if (tasks.length) {
            let timer;
            try {
                await Promise.race([Promise.all(tasks), new Promise(resolve => { timer = setTimeout(resolve, this.probeTimeoutMs); })]);
            }
            finally {
                clearTimeout(timer);
            }
            for (const [connection, task] of this.operatorCalls) {
                if (!unique.has(connection))
                    continue;
                const selection = unique.get(connection);
                this.db.prepare("UPDATE portal_connection_operator_requests SET state='uncertain',updated_at=? WHERE installation_id=? AND source_id=? AND option_id=? AND state='pending'").run(this.stamp(), this.installationId, selection.sourceId, selection.optionId);
            }
        }
    }
    reconcileOperator(actor, requestId, result) { this.authorize(actor); const row = this.db.prepare('SELECT * FROM portal_connection_operator_requests WHERE installation_id=? AND request_id=?').get(this.installationId, requestId); if (!row || !this.owners.includes(actor) && (this.agents[row.source_id]?.actor !== actor || !this.agents[row.source_id]?.optionIds.includes(row.option_id)))
        fail(403, 'This recovery request is not assigned to this account.'); if (row.state === 'resolved')
        fail(409, 'This original recovery request already has a confirmed working connection.'); if (!exact(result, ['state', 'phase', 'reference']) || !['accepted', 'needs-human', 'uncertain'].includes(result.state) || !token(result.reference) || result.state === 'accepted' && (!token(result.reference) || !['queued', 'working'].includes(result.phase)))
        fail(400, 'Use an actual recovery receipt, not a claim that the connection is repaired.'); this.db.prepare('UPDATE portal_connection_operator_requests SET state=?,phase=?,reference=?,updated_at=? WHERE installation_id=? AND request_id=?').run(result.state, result.phase ?? null, result.reference ?? null, this.stamp(), this.installationId, requestId); this.emit('portal-connection-operator', { requestId, sourceId: row.source_id, optionId: row.option_id }); return this.read(actor); }
    effectiveSelections(typeIds) { if (!Array.isArray(typeIds) || typeIds.some(id => !widgetDefinition(id)))
        throw Error('Known authorized card types required'); return this.current().bindings.filter(s => typeIds.includes(s.typeId)).map(s => structuredClone(s)); }
}
export function createPortalConnections({ db, installationId, owners, readers = [], approvedSources = [], defaults = [], agentBindings = {}, checkSource = null, onNeedsOperator = null, onChanged = null, canResolveOperator = null, probeTimeoutMs = 8000, now = Date.now }) {
    return new PortalConnections(arguments[0]);
}
