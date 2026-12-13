import { portalActorScope } from './portal-settings.mjs';
import { insightCardView } from './business-insight-card-source.mjs';
import { createHash } from 'node:crypto';
import { validateBoardOrder, reconcileManualOrder, normalizeBoardPriority, resolveBoardOrder } from '../shared/portal-board-order.mjs';
import { BUSINESS_WIDGETS, widgetDefinition, validateWidgetLayout, defaultWidgetLayout, normalizeWidgetSource } from '../shared/business-widgets.mjs';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(v);
const fault = (status, message) => { throw Object.assign(Error(message), { status }); };
const json = v => JSON.stringify(v), canonical = v => JSON.stringify(v, (_k, value) => value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value), fingerprint = v => createHash('sha256').update(canonical(v)).digest('hex');
const text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max && !/[\x00-\x1f<>]/.test(v);
export class BusinessWidgetBoard {
    constructor({ db, installationId, owners, readers = [], agentBindings = {}, routinesFromWorkforce = false, readSnapshot = null, snapshotTimeoutMs = 5000, initialWidgets = defaultWidgetLayout(), now = Date.now }) {
        this.db = db;
        this.installationId = installationId;
        this.owners = owners;
        this.readers = readers;
        this.agentBindings = agentBindings;
        this.routinesFromWorkforce = routinesFromWorkforce === true;
        this.readSnapshot = readSnapshot;
        this.snapshotTimeoutMs = snapshotTimeoutMs;
        this.initialWidgets = initialWidgets;
        this.now = now;
        this.authorize = this.authorize.bind(this);
        this.previousConnection = this.previousConnection.bind(this);
        this.rememberConnection = this.rememberConnection.bind(this);
        this.sourceSnapshot = this.sourceSnapshot.bind(this);
        this.sourceView = this.sourceView.bind(this);
        this.availability = this.availability.bind(this);
        this.originalReceipt = this.originalReceipt.bind(this);
        this.nextLayout = this.nextLayout.bind(this);
        this.checkAdditions = this.checkAdditions.bind(this);
        this.event = this.event.bind(this);
        this.identityCheck = this.identityCheck.bind(this);
        this.actorLabel = this.actorLabel.bind(this);
        this.mutate = this.mutate.bind(this);
        this.layoutPermission = this.layoutPermission.bind(this);
        this.readInternal = this.readInternal.bind(this);
        this.saveLayoutInternal = this.saveLayoutInternal.bind(this);
        this.saveOrderInternal = this.saveOrderInternal.bind(this);
        this.feedbackInternal = this.feedbackInternal.bind(this);
        this.restoreInternal = this.restoreInternal.bind(this);
        this.eventPage = this.eventPage.bind(this);
        this.sourceChanged = this.sourceChanged.bind(this);
        this.recordRejected = this.recordRejected.bind(this);
        this.audited = this.audited.bind(this);
        this.checkRequestInternal = this.checkRequestInternal.bind(this);
        this.currentCursor = this.currentCursor.bind(this);
        this.readIdentityInternal = this.readIdentityInternal.bind(this);
        if (!token(this.installationId) || !Array.isArray(this.owners) || !this.owners.length || this.owners.some(x => !token(x)) || !Array.isArray(this.readers) || this.readers.some(x => !token(x)))
            throw Error('Explicit installation and actor bindings required');
        if (!Number.isInteger(this.snapshotTimeoutMs) || this.snapshotTimeoutMs < 1 || this.snapshotTimeoutMs > 30000)
            throw Error('Invalid bounded snapshot timeout');
        this.bindings = structuredClone(this.agentBindings);
        this.initial = validateWidgetLayout(this.initialWidgets);
        for (const [type, b] of Object.entries(this.bindings))
            if (!widgetDefinition(type) || !b || Object.keys(b).some(k => !['actor', 'label', 'canConfigure'].includes(k)) || !token(b.actor) || !text(b.label, 100) || b.canConfigure !== undefined && typeof b.canConfigure !== 'boolean')
                throw Error('Invalid trusted operating-agent binding');
        this.fullReaders = new Set([...this.owners, ...this.readers]);
        this.readActors = new Set([...this.fullReaders, ...Object.values(this.bindings).map(b => b.actor)]);
        this.canRead = actor => this.readActors.has(actor);
        this.canReadType = (actor, type) => this.fullReaders.has(actor) || this.bindings[type]?.actor === actor;
        this.stamp = () => { const at = this.now(); if (!Number.isSafeInteger(at) || at < 0)
            throw Error('Invalid board clock'); return new Date(at).toISOString(); };
        this.db.exec(`CREATE TABLE IF NOT EXISTS business_widget_board_revisions(installation_id TEXT NOT NULL,revision INTEGER NOT NULL,widgets_json TEXT NOT NULL,actor TEXT NOT NULL,actor_label TEXT NOT NULL,kind TEXT NOT NULL,published_at TEXT NOT NULL,restored_from INTEGER,PRIMARY KEY(installation_id,revision));
 CREATE TABLE IF NOT EXISTS business_widget_instance_types(installation_id TEXT NOT NULL,widget_id TEXT NOT NULL,type_id TEXT NOT NULL,PRIMARY KEY(installation_id,widget_id));
 CREATE TABLE IF NOT EXISTS business_widget_board_notes(installation_id TEXT NOT NULL,note_seq INTEGER NOT NULL,widget_id TEXT NOT NULL,type_id TEXT NOT NULL,actor TEXT NOT NULL,actor_label TEXT NOT NULL,reporter_kind TEXT NOT NULL,status TEXT NOT NULL,summary TEXT NOT NULL,next_action TEXT,reported_at TEXT NOT NULL,PRIMARY KEY(installation_id,note_seq));
 CREATE TABLE IF NOT EXISTS business_widget_board_events(installation_id TEXT NOT NULL,sequence INTEGER NOT NULL,event_key TEXT NOT NULL,kind TEXT NOT NULL,revision INTEGER NOT NULL,observed_at TEXT NOT NULL,type_id TEXT,PRIMARY KEY(installation_id,sequence),UNIQUE(installation_id,event_key));
 CREATE TABLE IF NOT EXISTS business_widget_board_rejections(installation_id TEXT NOT NULL,sequence INTEGER NOT NULL,actor_label TEXT NOT NULL,operation TEXT NOT NULL,status INTEGER NOT NULL,request_id TEXT,recorded_at TEXT NOT NULL,actor TEXT,PRIMARY KEY(installation_id,sequence));
 CREATE TABLE IF NOT EXISTS business_widget_board_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,PRIMARY KEY(installation_id,actor,request_id));
 CREATE TABLE IF NOT EXISTS business_widget_source_connections(installation_id TEXT NOT NULL,type_id TEXT NOT NULL,first_verified_at TEXT NOT NULL,PRIMARY KEY(installation_id,type_id));`);
        this.revisionColumns = this.db.prepare('PRAGMA table_info(business_widget_board_revisions)').all();
        if (!this.revisionColumns.some(column => column.name === 'order_mode'))
            this.db.exec("ALTER TABLE business_widget_board_revisions ADD COLUMN order_mode TEXT NOT NULL DEFAULT 'automatic'");
        if (!this.revisionColumns.some(column => column.name === 'manual_order_json'))
            this.db.exec("ALTER TABLE business_widget_board_revisions ADD COLUMN manual_order_json TEXT NOT NULL DEFAULT '[]'");
        if (!this.db.prepare('PRAGMA table_info(business_widget_board_rejections)').all().some(c => c.name === 'actor'))
            this.db.exec('ALTER TABLE business_widget_board_rejections ADD COLUMN actor TEXT');
        this.eventScope = actor => { const types = Object.keys(this.bindings).filter(t => this.bindings[t].actor === actor); return this.fullReaders.has(actor) ? { sql: '', params: [] } : { sql: ' AND (type_id IS NULL OR type_id IN (' + types.map(() => '?').join(',') + '))', params: types }; };
        this.latest = () => this.db.prepare('SELECT * FROM business_widget_board_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 1').get(this.installationId);
        this.current = () => { const row = this.latest(); return { revision: row?.revision ?? 0, widgets: row ? JSON.parse(row.widgets_json) : structuredClone(this.initial), order: row ? validateBoardOrder({ mode: row.order_mode, manualOrder: JSON.parse(row.manual_order_json) }) : { mode: 'automatic', manualOrder: [] } }; };
        this.history = () => this.db.prepare('SELECT revision,actor_label AS actorLabel,kind,published_at AS publishedAt,restored_from AS restoredFrom FROM business_widget_board_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 20').all(this.installationId);
        this.configTypes = actor => new Set(Object.entries(this.bindings).filter(([, b]) => b.actor === actor && b.canConfigure === true).map(([type]) => type));
        this.readIdentity = actor => this.audited(actor, 'read', null, () => this.readIdentityInternal(actor));
        this.saveOrder = (actor, revision, order, requestId = null) => this.audited(actor, 'order', requestId, () => this.saveOrderInternal(actor, revision, order, requestId));
        this.checkRequest = (actor, requestId) => this.audited(actor, 'read', requestId, () => this.checkRequestInternal(actor, requestId));
        this.read = actor => this.audited(actor, 'read', null, () => this.readInternal(actor));
        this.saveLayout = (actor, revision, widgets, requestId = null) => this.audited(actor, 'layout', requestId, () => this.saveLayoutInternal(actor, revision, widgets, requestId));
        this.feedback = (actor, revision, note, requestId = null) => this.audited(actor, 'feedback', requestId, () => this.feedbackInternal(actor, revision, note, requestId));
        this.restore = (actor, revision, target, requestId = null) => this.audited(actor, 'restore', requestId, () => this.restoreInternal(actor, revision, target, requestId));
    }
    authorize(actor) { if (!this.canRead(actor))
        fault(403, 'This business board is not available for this account.'); }
    previousConnection(typeId) { return !!this.db.prepare('SELECT 1 FROM business_widget_source_connections WHERE installation_id=? AND type_id=?').get(this.installationId, typeId); }
    rememberConnection(typeId, view) { if (view.sourceVerified)
        this.db.prepare('INSERT OR IGNORE INTO business_widget_source_connections VALUES(?,?,?)').run(this.installationId, typeId, view.verifiedAt ?? this.stamp()); }
    // Discover only this actor's authorized types; browser layout does not grant source access.
    async sourceSnapshot(actor, widgets) { this.authorize(actor); const typeIds = BUSINESS_WIDGETS.filter(d => this.canReadType(actor, d.id)).map(d => d.id); let value = null, failed = false; try {
        if (typeof this.readSnapshot === 'function') {
            let timer;
            try {
                value = await Promise.race([Promise.resolve().then(() => this.readSnapshot({ installationId: this.installationId, typeIds, instances: widgets.filter(w => this.canReadType(actor, w.typeId)).map(w => ({ id: w.id, typeId: w.typeId, config: structuredClone(w.config) })) })), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Snapshot check timed out')), this.snapshotTimeoutMs); })]);
            }
            finally {
                clearTimeout(timer);
            }
        }
    }
    catch {
        failed = true;
    } const scoped = value?.installationId === this.installationId && ((value.sources && typeof value.sources === 'object') || (value.instances && typeof value.instances === 'object')); return { sources: scoped ? value.sources ?? {} : {}, instances: scoped ? value.instances ?? {} : {}, fallback: failed ? { state: 'error' } : value && !scoped ? { state: 'unknown' } : null }; }
    sourceView(typeId, bundle, config = {}, widgetId = null) { const raw = (widgetId ? bundle.instances[widgetId] : null) ?? bundle.sources[typeId] ?? bundle.fallback; const view = insightCardView(typeId, raw, { installationId: this.installationId, now: this.now() }) ?? normalizeWidgetSource(typeId, raw, { now: this.now(), config }); if (!raw && view.sourceStatus === 'not-connected' && this.previousConnection(typeId)) {
        view.sourceStatus = 'unknown';
        view.sourceMessage = 'Previously connected records did not answer. This saved card is kept for checking.';
        view.metric.qualifier = 'Needs checking';
    } this.rememberConnection(typeId, view); const insight = raw?.businessInsights, priority = normalizeBoardPriority(insight?.priority, { sourceStatus: insight?.sourceStatus, checkedAt: insight?.checkedAt, sourceDate: insight?.sourceDate, now: this.now(), maxAgeMs: insight?.maxAgeMs ?? 900000 }); if (priority) {
        const { checkedAt, sourceDate, qualifier, ...category } = priority;
        view.businessInsights = { priority: category, sourceStatus: 'current', checkedAt, sourceDate, maxAgeMs: insight?.maxAgeMs ?? 900000 };
    }
        // Link only verified schedules to the same activity view that supplied them.
        if (this.routinesFromWorkforce && typeId === 'routines' && view.sourceVerified === true && view.routineDetails?.complete === true) {
            view.actions = view.actions.map(action =>
                action.id === 'open-records' && action.available === true && action.effect === 'read-only'
                    ? { ...action, label: 'View workflows', href: '/today?view=desk&section=workforce' }
                    : action);
        }
        return view;
    }
    availability(actor, bundle) { return BUSINESS_WIDGETS.filter(d => this.canReadType(actor, d.id)).map(d => { const view = this.sourceView(d.id, bundle); return { typeId: d.id, available: view.sourceVerified === true, canAdd: view.sourceVerified === true && (this.owners.includes(actor) || this.configTypes(actor).has(d.id)), sourceStatus: view.sourceStatus, message: view.sourceMessage, checkedAt: view.verifiedAt, connectionHref: '/settings' }; }); }
    originalReceipt(actor, expectedRevision, kind, payload, requestId) { this.authorize(actor); if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
        fault(400, 'Reload the board before saving.'); if (requestId === null)
        return null; if (!token(requestId))
        fault(400, 'Keep a valid original request reference.'); const prior = this.db.prepare('SELECT * FROM business_widget_board_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId); if (!prior)
        return null; if (prior.payload_hash !== fingerprint({ kind, expectedRevision, payload }))
        fault(409, 'This request reference already belongs to different changes.'); return { appliedRevision: prior.applied_revision, duplicate: true, requestReceipt: { requestId, requestHash: prior.payload_hash, appliedRevision: prior.applied_revision } }; }
    nextLayout(actor, before, valid) { let next = valid; if (!this.owners.includes(actor)) {
        const allowed = this.configTypes(actor);
        if (!allowed.size)
            fault(403, 'This agent cannot change the board layout.');
        for (const w of valid.filter(w => !allowed.has(w.typeId))) {
            const old = before.widgets.find(x => x.id === w.id);
            if (canonical(old) !== canonical(w))
                fault(403, 'This agent can change only its assigned cards.');
        }
        const own = valid.filter(w => allowed.has(w.typeId)), existing = new Set(before.widgets.map(w => w.id));
        next = before.widgets.flatMap(w => allowed.has(w.typeId) ? own.filter(n => n.id === w.id) : [w]);
        next.push(...own.filter(w => !existing.has(w.id)));
    } this.layoutPermission(actor, before.widgets, next); this.identityCheck(next, before.widgets); return next; }
    checkAdditions(before, next, bundle) { const savedIds = new Set(before.widgets.map(w => w.id)); for (const widget of next.filter(w => !savedIds.has(w.id))) {
        const view = this.sourceView(widget.typeId, bundle, widget.config, widget.id);
        if (!view.sourceVerified)
            fault(400, 'Connect and check ' + widgetDefinition(widget.typeId).title + ' before adding it. Existing saved cards are unchanged.');
    } }
    event(kind, revision, eventKey, typeId = null, observedAt = null) { const old = this.db.prepare('SELECT * FROM business_widget_board_events WHERE installation_id=? AND event_key=?').get(this.installationId, eventKey); if (old) {
        if (kind === 'source-changed' && (old.kind !== kind || old.type_id !== typeId || old.observed_at !== observedAt))
            fault(409, 'This original source update already belongs to different evidence.');
        return old.sequence;
    } const seq = this.db.prepare('SELECT COALESCE(MAX(sequence),0)+1 n FROM business_widget_board_events WHERE installation_id=?').get(this.installationId).n; this.db.prepare('INSERT INTO business_widget_board_events VALUES(?,?,?,?,?,?,?)').run(this.installationId, seq, eventKey, kind, revision, observedAt ?? this.stamp(), typeId); return seq; }
    identityCheck(widgets, before) { for (const w of widgets) {
        const old = this.db.prepare('SELECT type_id FROM business_widget_instance_types WHERE installation_id=? AND widget_id=?').get(this.installationId, w.id)?.type_id ?? before.find(x => x.id === w.id)?.typeId;
        if (old && old !== w.typeId)
            fault(400, 'Use a new card identifier when changing the kind of card.');
    } }
    actorLabel(actor, typeId = null) { return this.owners.includes(actor) ? 'Business owner' : this.bindings[typeId]?.actor === actor ? this.bindings[typeId].label : Object.values(this.bindings).find(b => b.actor === actor)?.label ?? 'Authorized editor'; }
    mutate(actor, expectedRevision, kind, payload, build, requestId = null) {
        this.authorize(actor);
        if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
            fault(400, 'Reload the board before saving.');
        if (requestId !== null && !token(requestId))
            fault(400, 'Keep a valid original request reference.');
        const hash = fingerprint({ kind, expectedRevision, payload });
        this.db.exec('BEGIN IMMEDIATE');
        try {
            if (requestId !== null) {
                const prior = this.db.prepare('SELECT * FROM business_widget_board_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId);
                if (prior) {
                    if (prior.payload_hash !== hash)
                        fault(409, 'This request reference already belongs to different changes.');
                    this.db.exec('COMMIT');
                    return { appliedRevision: prior.applied_revision, duplicate: true, requestReceipt: { requestId, requestHash: prior.payload_hash, appliedRevision: prior.applied_revision } };
                }
            }
            const before = this.current();
            if (before.revision !== expectedRevision)
                fault(409, 'The board changed. Load the latest version before saving your draft.');
            const result = build(before);
            const widgets = validateWidgetLayout(result.widgets);
            this.identityCheck(widgets, before.widgets);
            const revision = before.revision + 1;
            const chosenOrder = result.order ?? before.order, order = validateBoardOrder({ mode: chosenOrder.mode, manualOrder: chosenOrder.mode === 'manual' ? reconcileManualOrder(chosenOrder.manualOrder, widgets) : [] });
            this.db.prepare('INSERT INTO business_widget_board_revisions(installation_id,revision,widgets_json,actor,actor_label,kind,published_at,restored_from,order_mode,manual_order_json) VALUES(?,?,?,?,?,?,?,?,?,?)').run(this.installationId, revision, json(widgets), actor, this.actorLabel(actor, result.typeId), kind, this.stamp(), result.restoredFrom ?? null, order.mode, json(order.manualOrder));
            for (const w of widgets)
                this.db.prepare('INSERT OR IGNORE INTO business_widget_instance_types VALUES(?,?,?)').run(this.installationId, w.id, w.typeId);
            if (result.note) {
                const seq = this.db.prepare('SELECT COALESCE(MAX(note_seq),0)+1 n FROM business_widget_board_notes WHERE installation_id=?').get(this.installationId).n, n = result.note;
                this.db.prepare('INSERT INTO business_widget_board_notes VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(this.installationId, seq, n.widgetId, n.typeId, actor, this.actorLabel(actor, n.typeId), this.owners.includes(actor) ? 'owner' : 'agent', n.status, n.text, n.nextAction ?? null, this.stamp());
            }
            this.event(kind, revision, 'revision:' + revision, result.typeId ?? null);
            if (requestId !== null)
                this.db.prepare('INSERT INTO business_widget_board_requests VALUES(?,?,?,?,?)').run(this.installationId, actor, requestId, hash, revision);
            this.db.exec('COMMIT');
            return { appliedRevision: revision, duplicate: false, ...requestId !== null ? { requestReceipt: { requestId, requestHash: hash, appliedRevision: revision } } : {} };
        }
        catch (e) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw e;
        }
    }
    layoutPermission(actor, before, next) { if (this.owners.includes(actor))
        return; const allowed = this.configTypes(actor); if (!allowed.size)
        fault(403, 'This agent cannot change the board layout.'); for (const id of new Set([...before.map(w => w.id), ...next.map(w => w.id)])) {
        const old = before.find(w => w.id === id), value = next.find(w => w.id === id);
        if (canonical(old) !== canonical(value) && (!old || allowed.has(old.typeId)) && (!value || allowed.has(value.typeId)))
            continue;
        if (canonical(old) !== canonical(value))
            fault(403, 'This agent can change only its assigned cards.');
    } }
    async readInternal(actor, sourceOverride = null) {
        this.authorize(actor);
        let board, versions, cursor, notes;
        this.db.exec('BEGIN');
        try {
            board = this.current();
            board = { ...board, widgets: board.widgets.filter(w => this.canReadType(actor, w.typeId)) };
            versions = this.fullReaders.has(actor) ? this.history() : [];
            const scope = this.eventScope(actor);
            cursor = this.db.prepare('SELECT COALESCE(MAX(sequence),0) n FROM business_widget_board_events WHERE installation_id=?' + scope.sql).get(this.installationId, ...scope.params).n;
            notes = new Map(board.widgets.map(w => [w.id, this.db.prepare('SELECT * FROM business_widget_board_notes WHERE installation_id=? AND widget_id=? AND type_id=? ORDER BY note_seq DESC LIMIT 1').get(this.installationId, w.id, w.typeId)]));
            this.db.exec('COMMIT');
        }
        catch (e) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw e;
        }
        const editable = this.configTypes(actor), bundle = sourceOverride ?? await this.sourceSnapshot(actor, board.widgets), catalog = this.availability(actor, bundle);
        const baseWidgets = [...board.widgets].sort((a, b) => a.y - b.y || a.x - b.x);
        const widgets = baseWidgets.map(w => { const def = widgetDefinition(w.typeId), view = this.sourceView(w.typeId, bundle, w.config, w.id), binding = this.bindings[w.typeId], note = notes.get(w.id); return { ...w, title: w.config.title ?? view.insightGroup?.title ?? def.title, ...view, metric: w.config.showMetric === false ? { ...view.metric, value: null, qualifier: 'Hidden by display preference' } : view.metric, agent: { label: binding?.label ?? def.operatorRole, status: note?.status ?? (binding ? 'waiting' : 'not-assigned'), summary: note?.summary ?? (binding ? 'No checked work update is saved yet.' : 'No operating partner is assigned to this card.'), updatedAt: note?.reported_at ?? null, nextAction: note?.next_action ?? null, feedbackVerified: false, qualifier: note ? 'Reported update — not proof that business work is complete.' : 'No update recorded', reportedBy: note ? { label: note.actor_label, kind: note.reporter_kind } : null } }; });
        const order = { mode: board.order.mode, manualOrder: board.order.manualOrder.filter(id => board.widgets.some(widget => widget.id === id)) }, display = resolveBoardOrder(widgets, order, { now: this.now() }), canChooseOrderMode = this.owners.includes(actor) || editable.size > 0 && this.current().widgets.every(widget => editable.has(widget.typeId));
        return { schema: 'business-widget-board.v1', installationId: this.installationId, actorScope: portalActorScope({ installationId: this.installationId, actor }), saveScope: portalActorScope({ installationId: this.installationId, actor }).slice(0, 24), revision: board.revision, widgets: display, order, displayOrder: display.map(widget => widget.id), canChooseOrderMode, catalog, canEditLayout: this.owners.includes(actor) || editable.size > 0, editableWidgetIds: board.widgets.filter(w => this.owners.includes(actor) || editable.has(w.typeId)).map(w => w.id), history: versions, eventCursor: cursor };
    }
    async saveLayoutInternal(actor, expectedRevision, widgets, requestId = null) { const valid = validateWidgetLayout(widgets), prior = this.originalReceipt(actor, expectedRevision, 'layout', valid, requestId); if (prior)
        return { ...await this.readInternal(actor), ...prior }; const before = this.current(); if (before.revision !== expectedRevision)
        fault(409, 'The board changed. Load the latest version before saving your draft.'); const next = this.nextLayout(actor, before, valid), added = next.some(w => !before.widgets.some(old => old.id === w.id)), bundle = added ? await this.sourceSnapshot(actor, next) : null; const receipt = this.mutate(actor, expectedRevision, 'layout', valid, current => { const merged = this.nextLayout(actor, current, valid); if (added)
        this.checkAdditions(current, merged, bundle); const geometryOrder = items => [...items].sort((a, b) => a.y - b.y || a.x - b.x).map(widget => widget.id), retained = new Set(merged.filter(widget => current.widgets.some(old => old.id === widget.id)).map(widget => widget.id)), moved = canonical(geometryOrder(current.widgets.filter(widget => retained.has(widget.id)))) !== canonical(geometryOrder(merged.filter(widget => retained.has(widget.id)))), allowed = this.configTypes(actor), full = this.owners.includes(actor) || allowed.size > 0 && current.widgets.every(widget => allowed.has(widget.typeId)); let order = current.order; if (moved && (full || current.order.mode === 'manual')) {
        const sorted = [...merged].sort((a, b) => a.y - b.y || a.x - b.x).map(widget => widget.id);
        if (full)
            order = { mode: 'manual', manualOrder: sorted };
        else {
            const own = sorted.filter(id => allowed.has(merged.find(widget => widget.id === id).typeId));
            let index = 0;
            order = { mode: 'manual', manualOrder: reconcileManualOrder(current.order.manualOrder, merged).map(id => allowed.has(merged.find(widget => widget.id === id).typeId) ? own[index++] : id) };
        }
    } return { widgets: merged, order }; }, requestId); return { ...await this.readInternal(actor, bundle), ...receipt }; }
    async saveOrderInternal(actor, expectedRevision, value, requestId = null) {
        const valid = validateBoardOrder(value), prior = this.originalReceipt(actor, expectedRevision, 'order', valid, requestId);
        if (prior)
            return { ...await this.readInternal(actor), ...prior };
        const receipt = this.mutate(actor, expectedRevision, 'order', valid, before => {
            const allowed = this.configTypes(actor), full = this.owners.includes(actor) || allowed.size > 0 && before.widgets.every(widget => allowed.has(widget.typeId));
            if (!this.owners.includes(actor) && !allowed.size)
                fault(403, 'This account cannot arrange the business cards.');
            const admitted = before.widgets.filter(widget => this.owners.includes(actor) || allowed.has(widget.typeId)), ids = admitted.map(widget => widget.id);
            if (valid.mode === 'manual' && (valid.manualOrder.length !== ids.length || valid.manualOrder.some(id => !ids.includes(id))))
                fault(403, 'Arrange only the existing cards assigned to this account.');
            if (!full && valid.mode !== before.order.mode)
                fault(403, 'This account can rearrange its assigned cards but cannot change the whole board order.');
            let order = valid;
            if (!full && valid.mode === 'manual') {
                const arranged = reconcileManualOrder(before.order.manualOrder, [...before.widgets].sort((a, b) => a.y - b.y || a.x - b.x)), own = new Set(ids);
                let index = 0;
                order = { mode: 'manual', manualOrder: arranged.map(id => own.has(id) ? valid.manualOrder[index++] : id) };
            }
            return { widgets: before.widgets, order };
        }, requestId);
        return { ...await this.readInternal(actor), ...receipt };
    }
    async feedbackInternal(actor, expectedRevision, value, requestId = null) {
        if (!value || typeof value !== 'object' || Object.keys(value).some(k => !['widgetId', 'text', 'status', 'nextAction'].includes(k)) || !token(value.widgetId) || !text(value.text, 2000) || !['note', 'working', 'waiting', 'needs-owner', 'reported-complete'].includes(value.status) || value.nextAction !== undefined && !text(value.nextAction, 500))
            fault(400, 'Use a short work update and a clear next step. Do not post metrics or permissions here.');
        const receipt = this.mutate(actor, expectedRevision, 'feedback', value, before => { const w = before.widgets.find(w => w.id === value.widgetId); if (!w)
            fault(404, 'That card is not on this board.'); if (!this.owners.includes(actor) && this.bindings[w.typeId]?.actor !== actor)
            fault(403, 'This agent is not assigned to this card.'); return { widgets: before.widgets, typeId: w.typeId, note: { ...value, typeId: w.typeId } }; }, requestId);
        return { ...await this.readInternal(actor), ...receipt };
    }
    async restoreInternal(actor, expectedRevision, targetRevision, requestId = null) {
        if (!this.owners.includes(actor))
            fault(403, 'Only a business owner can restore the whole board.');
        if (!Number.isSafeInteger(targetRevision) || targetRevision < 0)
            fault(400, 'Choose a saved board version.');
        const prior = this.originalReceipt(actor, expectedRevision, 'restore', { targetRevision }, requestId);
        if (prior)
            return { ...await this.readInternal(actor), ...prior };
        const before = this.current();
        if (before.revision !== expectedRevision)
            fault(409, 'The board changed. Load the latest version before saving your draft.');
        const row = this.db.prepare('SELECT widgets_json,order_mode,manual_order_json FROM business_widget_board_revisions WHERE installation_id=? AND revision=?').get(this.installationId, targetRevision);
        if (targetRevision !== 0 && !row)
            fault(404, 'That saved board version is not available.');
        const target = targetRevision === 0 ? this.initial : JSON.parse(row.widgets_json), added = target.some(w => !before.widgets.some(old => old.id === w.id)), bundle = added ? await this.sourceSnapshot(actor, target) : null;
        const receipt = this.mutate(actor, expectedRevision, 'restore', { targetRevision }, current => { if (added)
            this.checkAdditions(current, target, bundle); return { widgets: target, restoredFrom: targetRevision, order: targetRevision === 0 ? { mode: 'automatic', manualOrder: [] } : validateBoardOrder({ mode: row.order_mode, manualOrder: JSON.parse(row.manual_order_json) }) }; }, requestId);
        return { ...await this.readInternal(actor, bundle), ...receipt };
    }
    eventPage(actor, after = 0) { this.authorize(actor); if (!Number.isSafeInteger(after) || after < 0)
        fault(400, 'Use a valid update position.'); const scope = this.eventScope(actor); return this.db.prepare('SELECT sequence,kind,revision,observed_at AS observedAt,type_id AS typeId FROM business_widget_board_events WHERE installation_id=? AND sequence>?' + scope.sql + ' ORDER BY sequence LIMIT 100').all(this.installationId, after, ...scope.params); }
    sourceChanged({ eventId, typeId, observedAt }) { if (typeof eventId !== 'string' || !/^[-A-Za-z0-9:._/]{1,250}$/.test(eventId) || !widgetDefinition(typeId) || typeof observedAt !== 'string' || !Number.isFinite(Date.parse(observedAt)) || Date.parse(observedAt) > this.now() + 60000)
        fault(400, 'A valid original source update is required.'); this.db.exec('BEGIN IMMEDIATE'); try {
        const sequence = this.event('source-changed', this.current().revision, 'source:' + eventId, typeId, observedAt);
        this.db.exec('COMMIT');
        return { sequence };
    }
    catch (e) {
        if (this.db.isTransaction)
            this.db.exec('ROLLBACK');
        throw e;
    } }
    recordRejected(actor, { operation = 'board', status = 500, requestId = null } = {}) { const allowed = new Set(['read', 'layout', 'order', 'feedback', 'restore', 'events', 'http']); const code = [400, 403, 404, 405, 409, 413, 415, 429, 500].includes(status) ? status : 500; const seq = this.db.prepare('SELECT COALESCE(MAX(sequence),0)+1 n FROM business_widget_board_rejections WHERE installation_id=?').get(this.installationId).n; this.db.prepare('INSERT INTO business_widget_board_rejections(installation_id,sequence,actor_label,operation,status,request_id,recorded_at,actor) VALUES(?,?,?,?,?,?,?,?)').run(this.installationId, seq, this.canRead(actor) ? this.actorLabel(actor) : 'Unrecognized account', allowed.has(operation) ? operation : 'board', code, token(requestId) ? requestId : null, this.stamp(), token(actor) ? actor : null); }
    async audited(actor, operation, requestId, run) { try {
        return await run();
    }
    catch (e) {
        this.recordRejected(actor, { operation, status: e.status ?? 500, requestId });
        e.boardAudited = true;
        throw e;
    } }
    async checkRequestInternal(actor, requestId) { this.authorize(actor); if (!token(requestId))
        fault(400, 'Use the original save reference.'); const row = this.db.prepare('SELECT applied_revision,payload_hash FROM business_widget_board_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId); return row ? { ...await this.readInternal(actor), appliedRevision: row.applied_revision, duplicate: true, requestReceipt: { requestId, requestHash: row.payload_hash, appliedRevision: row.applied_revision } } : null; }
    currentCursor(actor) { this.authorize(actor); const scope = this.eventScope(actor); return this.db.prepare('SELECT COALESCE(MAX(sequence),0) n FROM business_widget_board_events WHERE installation_id=?' + scope.sql).get(this.installationId, ...scope.params).n; }
    readIdentityInternal(actor) { this.authorize(actor); return { schema: 'business-widget-identity.v1', installationId: this.installationId, actorScope: portalActorScope({ installationId: this.installationId, actor }) }; }
}
export function createBusinessWidgetBoard({ db, installationId, owners, readers = [], agentBindings = {}, routinesFromWorkforce = false, readSnapshot = null, snapshotTimeoutMs = 5000, initialWidgets = defaultWidgetLayout(), now = Date.now }) {
    return new BusinessWidgetBoard(arguments[0]);
}
