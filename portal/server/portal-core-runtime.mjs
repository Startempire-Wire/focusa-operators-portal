import { handleNotificationHttp } from './portal-notification-service.mjs';
import { createPortalCalendarSettingsHttp } from './portal-calendar-settings-http.mjs';
import { createPortalCalendarHttp } from './portal-calendar-http.mjs';
import { createArchiveOutlookSource } from './archive-outlook-source.mjs';
import { createUiAiEvidenceHttp } from './uiai-evidence-http.mjs';
import { createPortalOperatorRecovery } from './portal-operator-recovery.mjs';
import { portalOperatorRecoveryHttp } from './portal-operator-recovery-http.mjs';
import { createBusinessInsightCardSource } from './business-insight-card-source.mjs';
import { createPortalConnectionRuntime } from './portal-connection-runtime.mjs';
import { createPortalOperatorDispatch } from './portal-operator-dispatch.mjs';
import { createPortableOfficeCardSource } from './portable-office-card-source.mjs';
import { readPublishedReportCards } from './published-report-card-reader.mjs';
import { createBusinessOutlookSource } from './business-outlook-source.mjs';
import { createNativeRoutineInventoryReader } from './native-routine-inventory.mjs';
import { createRoutineCatalogSource } from './routine-catalog-source.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createPredictionHistory, createFocusaPredictionCliReader } from './prediction-history.mjs';
import { createPredictionHistoryHttp } from './prediction-history-http.mjs';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createCachedBusinessWidgetSource, createRoutineStatusWidgetSource } from './business-widget-cached-sources.mjs';
import { createPortalLiveEvents } from './portal-live-events.mjs';
/** Optional reusable metadata services; existing business execution remains separate. */
import { createFinanceCashSource } from './finance-cash-source.mjs';
import { createBusinessWidgetBoard } from './business-widget-board.mjs';
import { createBusinessWidgetBoardHttp } from './business-widget-board-http.mjs';
import { createAdminNetworkView } from './admin-network-view.mjs';
import { createAdminNetworkCollector } from './admin-network-collector.mjs';
import { defaultWidgetLayout } from '../shared/business-widgets.mjs';
export class PortalCoreRuntime {
    constructor({ db, config = null, origin, financeBinding = null, readWidgetSnapshot = null, readBusinessSnapshot = null, networkSnapshotReader = null, predictionReader = null, readReports = null, evidenceReader = null, routineJobsReader = null, operatorDispatch = null, operatorRecovery = null, readWorkforceResources = null, readBusinessRevision = () => null, readSettingsRevision = () => null, calendarReader = null, calendarConfigurationFactory = null, notificationFactory = null, subscribeDeployment = null } = {}) {
        this.db = db;
        this.config = config;
        this.origin = origin;
        this.readWidgetSnapshot = readWidgetSnapshot;
        this.readBusinessSnapshot = readBusinessSnapshot;
        this.networkSnapshotReader = networkSnapshotReader;
        this.predictionReader = predictionReader;
        this.readReports = readReports;
        this.evidenceReader = evidenceReader;
        this.routineJobsReader = routineJobsReader;
        this.operatorDispatch = operatorDispatch;
        this.operatorRecovery = operatorRecovery;
        this.readWorkforceResources = readWorkforceResources;
        this.readBusinessRevision = readBusinessRevision;
        this.readSettingsRevision = readSettingsRevision;
        this.calendarReader = calendarReader;
        this.calendarConfigurationFactory = calendarConfigurationFactory;
        this.notificationFactory = notificationFactory;
        this.subscribeDeployment = subscribeDeployment;
        this.close = this.close.bind(this);
        if (this.notificationFactory !== null && typeof this.notificationFactory !== 'function')
            throw Error('Explicit notification owner factory required');
        if (!this.config) {
            if (financeBinding !== null || this.operatorRecovery !== null || this.notificationFactory !== null)
                throw Error('Recovery needs an explicit core installation');
            return null;
        }
        const { installationId, owners, readers = [], agentBindings = {}, network } = this.config;
        this.installationId = installationId;
        this.owners = owners;
        this.readers = readers;
        this.agentBindings = agentBindings;
        this.networkInternal = network;
        this.sources = this.config.widgetSources ?? (this.config.widgetSource ? [{ kind: 'watch', ...this.config.widgetSource }] : []);
        if (!Array.isArray(this.sources) || this.sources.length > 6)
            throw Error('Explicit bounded widget sources required');
        this.used = new Set();
        this.providers = [];
        this.adapters = this.sources.map((source, index) => { if (!source || source.binding?.installationId !== this.installationId || !['watch', 'routine-status'].includes(source.kind))
            throw Error('Widget source installation does not match'); for (const type of source.cache?.allowedTypes ?? []) {
            if (this.used.has(type))
                throw Error('One authoritative source per widget type required');
            this.used.add(type);
        } const { kind, sourceId, optionId, ...options } = source; const read = (kind === 'watch' ? createCachedBusinessWidgetSource : createRoutineStatusWidgetSource)(options); if (sourceId)
            this.providers.push({ sourceId, optionId: optionId ?? 'primary', cardTypes: source.cache.allowedTypes, readSnapshot: read }); return read; });
        this.officeAdapters = (this.config.officeCardSources ?? []).map(source => { if (source.binding?.installationId !== this.installationId)
            throw Error('Office card source installation mismatch'); const types = [...source.sources?.custody ? ['inbox'] : [], ...source.sources?.documents ? ['documents'] : [], ...source.sources?.reports ? ['reports'] : []]; for (const type of types) {
            if (this.used.has(type))
                throw Error('One authoritative source per widget type required');
            this.used.add(type);
        } const read = createPortableOfficeCardSource({ ...source, readReports: source.sources?.reports ? async (scope) => ({ installationId: scope.installationId, account: scope.account, requestActor: scope.requestActor, response: readPublishedReportCards({ root: scope.root, account: scope.account, actor: scope.requestActor, allowedActors: scope.readActors }) }) : null }); if (source.sourceId)
            this.providers.push({ sourceId: source.sourceId, optionId: source.optionId ?? 'primary', cardTypes: types, readSnapshot: read }); return read; });
        this.insightConfig = this.config.businessInsights;
        this.insightReader = this.insightConfig ? createBusinessInsightCardSource({ installationId: this.installationId, ...this.insightConfig, readBusiness: this.readBusinessSnapshot }) : null;
        if (this.insightReader) {
            for (const typeId of Object.keys(this.insightConfig.mappings)) {
                if (this.used.has(typeId))
                    throw Error('One authoritative source per business card required');
                this.used.add(typeId);
            }
            if (this.insightConfig.sourceId)
                this.providers.push({ sourceId: this.insightConfig.sourceId, optionId: this.insightConfig.optionId ?? 'primary', cardTypes: Object.keys(this.insightConfig.mappings), readSnapshot: this.insightReader });
        }
        this.allAdapters = [...this.adapters, ...this.officeAdapters, ...this.insightReader ? [this.insightReader] : []];
        this.executeInventory = promisify(execFile);
        this.catalog = this.config.routineCatalog;
        this.catalogReader = this.catalog ? createRoutineCatalogSource({ installationId: this.installationId, definitions: this.catalog.definitions, cacheMs: this.catalog.cacheMs ?? 60000, timeoutMs: this.catalog.timeoutMs ?? 6000, readJobs: this.routineJobsReader ?? (this.catalog.nativeStore ? createNativeRoutineInventoryReader({ installationId: this.installationId, ...this.catalog.nativeStore, jobIds: this.catalog.definitions.flatMap(d => d.jobIds) }) : null) ?? (this.catalog.binary ? async (request) => { if (request.installationId !== this.installationId)
                throw Error('Routine inventory scope mismatch'); const { stdout } = await this.executeInventory(this.catalog.binary, ['cron', 'list', '--all', '--json', '--timeout', '6000'], { timeout: 8000, maxBuffer: 1048576, windowsHide: true }); const value = JSON.parse(stdout); if (!Array.isArray(value.jobs))
                throw Error('Routine inventory unavailable'); return { complete: value.hasMore !== true && (!Number.isSafeInteger(value.total) || value.total === value.jobs.length), total: value.total ?? value.jobs.length, observedAt: new Date().toISOString(), jobs: value.jobs }; } : null) }) : null;
        // Build the approved list and its counts from a single, already scoped
        // snapshot. Never discover jobs or infer a count from partial coverage.
        if (this.catalog?.fromAssignedActivity === true && this.routineJobsReader) {
            this.catalogReader = async request => {
                if (request?.installationId !== this.installationId) throw Error('Routine inventory scope mismatch');
                const value = await this.routineJobsReader({ installationId: this.installationId });
                if (!value || value.installationId !== this.installationId || !value.complete || !Array.isArray(value.definitions))
                    return { installationId: this.installationId, sources: {} };
                return createRoutineCatalogSource({ installationId: this.installationId, definitions: value.definitions, readJobs: async () => value })(request);
            };
        }
        if (this.catalogReader)
            this.used.add('routines');
        this.snapshot = this.allAdapters.length || this.catalogReader ? async (request) => { const results = await Promise.all(this.allAdapters.map(read => read(request))); const all = {}; for (const result of results) {
            if (result?.installationId !== this.installationId)
                continue;
            Object.assign(all, result.sources ?? {});
        } if (this.catalogReader) {
            const value = await this.catalogReader(request);
            if (value?.sources?.routines) {
                const attention = all.routines, raw = value.sources.routines;
                if (raw.routineDetails && attention?.state === 'current' && attention.meaning === 'verified-routines-needing-action' && Number.isSafeInteger(attention.value))
                    raw.routineDetails.attention = { count: attention.value, observedAt: attention.verifiedAt };
                all.routines = raw;
            }
        } return { installationId: this.installationId, sources: all }; } : null;
        if (this.catalogReader && this.catalog.sourceId)
            this.providers.push({ sourceId: this.catalog.sourceId, optionId: this.catalog.optionId ?? 'primary', cardTypes: ['routines'], readSnapshot: this.catalogReader });
        if (financeBinding !== null) {
            // The board shares one snapshot across all full readers and the assigned card agent.
            const audience = new Set([...owners, ...readers]);
            const agent = agentBindings['cash-position']?.actor;
            if (agent) audience.add(agent);
            const allowed = financeBinding.readActors;
            if (!this.config.connections || financeBinding.installationId !== installationId ||
                !audience.has(financeBinding.actor) || !Array.isArray(allowed) ||
                audience.size !== allowed.length || [...audience].some(actor => !allowed.includes(actor)) ||
                this.used.has('cash-position'))
                throw Error('Explicit finance installation, connection and cash audience required');
            this.providers.push(createFinanceCashSource(financeBinding));
            this.used.add('cash-position');
        }
        if (this.config.connections && this.readWidgetSnapshot)
            throw Error('Connection selections require explicit registered source adapters, not an overriding snapshot');
        this.initialDispatch = this.operatorDispatch ?? (this.config.connectionOperator ? createPortalOperatorDispatch({ installationId: this.installationId, ...this.config.connectionOperator }) : null);
        this.approvedActors = new Set([...this.owners, ...this.readers, ...Object.values(this.agentBindings).map(binding => binding.actor), ...Object.values(this.config.connections?.agentBindings ?? {}).map(binding => binding.actor), ...(this.networkInternal?.adminActors ?? []), ...Object.keys(this.config.predictions?.authors ?? {}), ...(this.config.predictions?.outcomeActors ?? [])]);
        if (this.operatorRecovery !== null && (!this.operatorRecovery || typeof this.operatorRecovery !== 'object' || Array.isArray(this.operatorRecovery) || Object.keys(this.operatorRecovery).some(key => !['functions', 'invoke', 'notifyAssigned', 'remindAssigned', 'reconcileAdmission', 'technicalActors', 'onChanged', 'now', 'minIntervalMs', 'maxBackoffMs', 'reminderAfterMs', 'timeoutMs', 'maxFunctionsPerTick'].includes(key)) || !Array.isArray(this.operatorRecovery.functions) || typeof this.operatorRecovery.invoke !== 'function' || this.operatorRecovery.functions.some(fn => !this.approvedActors.has(fn?.assignedActor)) || this.operatorRecovery.technicalActors !== undefined && !Array.isArray(this.operatorRecovery.technicalActors) || (this.operatorRecovery.technicalActors ?? []).some(actor => !this.approvedActors.has(actor))))
            throw Error('Explicit previously assigned recovery actors and injected registered functions required');
        this.recovery = this.operatorRecovery === null ? null : createPortalOperatorRecovery({ ...this.operatorRecovery, db: this.db, installationId: this.installationId, owners: this.owners, readers: this.readers, notifyAssigned: this.operatorRecovery.notifyAssigned ?? this.initialDispatch });
        this.recoveryConnections = (this.operatorRecovery?.functions ?? []).map(fn => ({ sourceId: fn.sourceId, optionId: fn.optionId, assignedActor: fn.assignedActor }));
        for (const binding of this.recoveryConnections) {
            const source = this.config.connections?.approvedSources?.find(source => source.id === binding.sourceId && source.options.some(option => option.id === binding.optionId)), assigned = this.config.connections?.agentBindings?.[binding.sourceId];
            if (source && assigned && assigned.actor !== binding.assignedActor)
                throw Error('Recovery and connection operating-partner assignments must match');
        }
        this.connectionOperator = this.recovery ? request => this.recoveryConnections.some(binding => binding.sourceId === request.sourceId && binding.optionId === request.optionId) ? this.recovery.onNeedsOperator(request) : this.initialDispatch?.(request) ?? {} : this.initialDispatch;
        this.recoveryHttp = this.recovery ? { handle: (req, res, actor) => portalOperatorRecoveryHttp(req, res, this.recovery, actor, this.origin) } : null;
        this.connections = this.config.connections ? createPortalConnectionRuntime({ db: this.db, installationId: this.installationId, owners: this.owners, readers: this.readers, config: this.config.connections, providers: this.providers, manualFinance: financeBinding, onNeedsOperator: this.connectionOperator, canResolveOperator: this.recovery?.canResolveConnection ?? null, origin: this.origin }) : null;
        this.store = createBusinessWidgetBoard({ db: this.db, installationId: this.installationId, owners: this.owners, readers: this.readers, agentBindings: this.agentBindings, routinesFromWorkforce: this.catalog?.fromAssignedActivity === true && !!this.routineJobsReader, snapshotTimeoutMs: this.config.snapshotTimeoutMs ?? 5000, readSnapshot: this.connections?.readSnapshot ?? this.readWidgetSnapshot ?? this.snapshot, initialWidgets: defaultWidgetLayout(['operating-partner', 'needs-you', 'inbox', 'bookings', 'reports', 'routines', 'documents', 'issues-recovery', ...(financeBinding ? ['cash-position'] : [])].sort((a, b) => Number(this.used.has(b)) - Number(this.used.has(a)))) });
        this.board = createBusinessWidgetBoardHttp({ store: this.store, origin: this.origin });
        this.view = this.networkInternal ? createAdminNetworkView({ ...this.networkInternal, installationId: this.installationId, readSnapshot: this.networkSnapshotReader ?? createAdminNetworkCollector({ ...this.networkInternal, installationId: this.installationId }) }) : null;
        this.predictions = null;
        this.predictionStore = null;
        if (this.config.predictions) {
            const p = this.config.predictions, nativeScope = p.nativeScope ?? p.scope;
            this.predictionStore = createPredictionHistory({ db: this.db, installationId: this.installationId, scope: p.scope, owners: this.owners, readers: this.readers, authors: p.authors ?? {}, outcomeActors: p.outcomeActors ?? [] });
            const execute = promisify(execFile), reader = this.predictionReader ?? (p.binary ? createFocusaPredictionCliReader({ installationId: this.installationId, scope: nativeScope, actors: [p.sourceActor], binary: p.binary, execute: async ({ file, args }) => { const result = await execute(file, args, { cwd: nativeScope.root_scope.root_path, timeout: 6000, maxBuffer: 262144, windowsHide: true }); return JSON.parse(result.stdout); } }) : null);
            this.predictions = createPredictionHistoryHttp({ readArchiveOutlook: createArchiveOutlookSource({ installationId: this.installationId, readReports: this.readReports }), readBusinessOutlook: createBusinessOutlookSource({ installationId: this.installationId, binding: this.config.businessOutlook ?? null }), store: this.predictionStore, focusaReader: reader, focusaActor: p.sourceActor ?? null, actors: [...this.owners, ...this.readers, ...Object.keys(p.authors ?? {}), ...p.outcomeActors ?? []].filter((v, i, all) => all.indexOf(v) === i), origin: this.origin });
        }
        this.evidence = this.evidenceReader ? createUiAiEvidenceHttp({ reader: this.evidenceReader, installationId: this.installationId, origin: this.origin }) : null;
        this.calendarSetup = this.calendarConfigurationFactory ? this.calendarConfigurationFactory({ db: this.db, installationId: this.installationId, owners: this.owners, readers: this.readers }) : null;
        if (this.calendarSetup && (this.calendarSetup.configuration?.installationId !== this.installationId || this.calendarSetup.reader?.installationId !== this.installationId))
            throw Error('Calendar configuration installation mismatch');
        if (this.calendarSetup)
            this.calendarReader = this.calendarSetup.reader;
        this.calendarSettings = this.calendarSetup ? createPortalCalendarSettingsHttp({ store: this.calendarSetup.configuration, installationId: this.installationId, origin: this.origin, canRead: actor => this.store.canRead(actor) }) : null;
        this.calendar = this.calendarReader ? createPortalCalendarHttp({ reader: this.calendarReader, installationId: this.installationId, origin: this.origin, canRead: actor => this.store.canRead(actor) }) : null;
        this.notifications = this.notificationFactory ? this.notificationFactory({ db: this.db, installationId: this.installationId, owners: this.owners, readers: this.readers, agentBindings: this.agentBindings }) : null;
        if (this.notificationFactory && (!this.notifications || this.notifications.installationId !== this.installationId || !['execute', 'currentRevision', 'preferences'].every(k => typeof this.notifications[k] === 'function')))
            throw Error('Notification owner installation mismatch');
        this.notificationsHttp = this.notifications ? { handle: async (req, res, actor) => {
                const url = new URL(req.url, this.origin), send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(body)); };
                if (url.origin !== this.origin || url.pathname !== '/api/chat/notifications')
                    return send(404, { error: 'This update view is not available.' });
                if (req.headers.origin && req.headers.origin !== this.origin || req.headers['sec-fetch-site'] === 'cross-site' || req.method === 'POST' && req.headers.origin !== this.origin)
                    return send(403, { error: 'Open your assigned private office before changing updates.' });
                if (req.method === 'POST' && !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? ''))
                    return send(415, { error: 'The update request could not be read.' });
                const result = await handleNotificationHttp({ req, url, service: this.notifications, actor });
                return send(result.status, result.body);
            } } : null;
        this.live = createPortalLiveEvents({ subscribeDeployment: this.subscribeDeployment, readResources: this.readWorkforceResources, canRead: actor => this.store.canRead(actor) || this.recovery?.canRead(actor) === true, readKey: async actor => ({ notifications: (() => { try {
                    return this.notifications?.currentRevision(actor) ?? null;
                }
                catch {
                    return null;
                } })(), calendarSettings: (() => { try {
                    return this.calendarSetup?.configuration.currentRevision(actor) ?? null;
                }
                catch {
                    return null;
                } })(), calendar: (() => { try {
                    return this.calendarReader?.revisionKey?.(actor) ?? null;
                }
                catch {
                    return null;
                } })(), recovery: (() => { try {
                    return this.recovery?.currentRevision(actor) ?? null;
                }
                catch {
                    return null;
                } })(), connections: (() => { try {
                    return this.connections?.revisionKey(actor) ?? null;
                }
                catch {
                    return null;
                } })(), board: (() => { try {
                    return this.store.currentCursor(actor);
                }
                catch {
                    return null;
                } })(), predictions: (() => { try {
                    return this.predictionStore?.currentCursor(actor) ?? null;
                }
                catch {
                    return null;
                } })(), business: await (async () => { try {
                    return await this.readBusinessRevision(actor);
                }
                catch {
                    return null;
                } })(), source: this.sources.map(source => { try {
                    const stat = statSync(resolve(source.binding.root, source.cache.path));
                    return [stat.mtimeMs, stat.size];
                }
                catch {
                    return null;
                } }), settings: (() => { try {
                    return this.readSettingsRevision(actor);
                }
                catch {
                    return null;
                } })() }) });
        this.calendarSource = this.calendarReader;
        this.network = this.view;
    }
    close() { this.live.close(); this.board.close(); }
}
export function createPortalCoreRuntime({ db, config = null, origin, financeBinding = null, readWidgetSnapshot = null, readBusinessSnapshot = null, networkSnapshotReader = null, predictionReader = null, readReports = null, evidenceReader = null, routineJobsReader = null, operatorDispatch = null, operatorRecovery = null, readWorkforceResources = null, readBusinessRevision = () => null, readSettingsRevision = () => null, calendarReader = null, calendarConfigurationFactory = null, notificationFactory = null, subscribeDeployment = null } = {}) {
    if(!arguments[0]?.config){if(financeBinding!==null||arguments[0]?.operatorRecovery||arguments[0]?.notificationFactory)throw Error('An explicit core installation is required');return null;}return new PortalCoreRuntime(arguments[0]);
}
