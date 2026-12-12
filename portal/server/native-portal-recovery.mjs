/** Native installation binding. No discovery, business effects, new agent session or recurring clock. */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, lstatSync, openSync, closeSync, readSync, fstatSync, constants } from 'node:fs';
import { resolve, isAbsolute, sep } from 'node:path';
import { createPortalOperatorRecovery } from './portal-operator-recovery.mjs';
import { portalOperatorRecoveryHttp } from './portal-operator-recovery-http.mjs';
import { createNativeRoutineInventoryReader } from './native-routine-inventory.mjs';
import { createRoutineCatalogSource } from './routine-catalog-source.mjs';
import { normalizeWidgetSource } from '../shared/business-widgets.mjs';
const token = value => typeof value === 'string' && /^[-A-Za-z0-9._:@+]{1,120}$/.test(value), id = value => typeof value === 'string' && /^[a-f0-9]{12,32}$/.test(value), hash = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
const fail = message => { throw Error(message); };
function safeFile(path, max) { if (!isAbsolute(path) || resolve(path) !== path || realpathSync(path) !== path || lstatSync(path).isSymbolicLink())
    fail('Native recovery file binding changed'); const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW); try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > max)
        fail('Native recovery requires a bounded regular file');
    const data = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < data.length) {
        const size = readSync(fd, data, offset, data.length - offset, null);
        if (!size)
            break;
        offset += size;
    }
    if (offset !== data.length || fstatSync(fd).size !== stat.size)
        fail('Native recovery file changed during read');
    return { data, stat, digest: hash(data) };
}
finally {
    closeSync(fd);
} }
const proof = (scope, status, reasonCode, evidence, now, blocker = null) => ({ ...scope, status, reasonCode, checkedAt: new Date(now()).toISOString(), proofId: 'native-' + hash({ scope: { installationId: scope.installationId, functionId: scope.functionId, sourceId: scope.sourceId, optionId: scope.optionId, requestId: scope.requestId }, status, reasonCode, evidence }).slice(0, 48), ...(blocker ? { blocker } : {}) });
function assertScope(input, expected) { if (input.installationId !== expected.installationId || input.functionId !== expected.functionId || input.sourceId !== expected.sourceId || input.optionId !== expected.optionId || input.assignedActor !== expected.assignedActor)
    fail('Native recovery function scope mismatch'); }
export function createNativePortalRecoveryOptions({ portalConfig, historicalReceipt, retainedAgent, invoke, now = Date.now, verifyRecoveredReceipt = null } = {}) {
    const installationId = portalConfig?.installationId, catalog = portalConfig?.routineCatalog, source = catalog?.sourceId, optionId = catalog?.optionId ?? 'primary', routineActor = portalConfig?.connections?.agentBindings?.[source]?.actor, documentSource = portalConfig?.officeCardSources?.find(item => item.sourceId === historicalReceipt?.sourceId), documentOption = historicalReceipt?.optionId ?? 'primary', documentActor = portalConfig?.connections?.agentBindings?.[historicalReceipt?.sourceId]?.actor;
    if (!token(installationId) || !catalog?.nativeStore || !Array.isArray(catalog.definitions) || !catalog.definitions.length || !token(source) || !token(optionId) || !token(documentOption) || !token(routineActor) || !token(documentActor) || !id(historicalReceipt?.receiptId) || !documentSource?.sources?.documents || typeof invoke !== 'function' || !retainedAgent || ['notifyAssigned', 'remindAssigned', 'reconcileAdmission'].some(key => typeof retainedAgent[key] !== 'function') || verifyRecoveredReceipt !== null && typeof verifyRecoveredReceipt !== 'function')
        fail('Explicit native routine, document and retained-operator bindings required');
    const root = documentSource.binding.root, directory = resolve(root, documentSource.sources.documents.path), receiptPath = resolve(directory, historicalReceipt.receiptId + '.json'), reconciliationPath = historicalReceipt.reconciliationPath, account = documentSource.binding.account;
    if (!isAbsolute(root) || resolve(root) !== root || !receiptPath.startsWith(root + sep) || !isAbsolute(reconciliationPath ?? '') || documentSource.binding.installationId !== installationId || !account)
        fail('Native historical receipt is outside its approved document binding');
    const jobIds = catalog.definitions.flatMap(definition => definition.jobIds), inventory = createNativeRoutineInventoryReader({ installationId, ...catalog.nativeStore, jobIds, now });
    const routineBinding = { installationId, functionId: 'native-routine-source', sourceId: source, optionId, assignedActor: routineActor }, documentBinding = { installationId, functionId: 'historical-document-receipt', sourceId: historicalReceipt.sourceId, optionId: documentOption, assignedActor: documentActor };
    const routineCheck = async (input) => { assertScope(input, routineBinding); try {
        const read = createRoutineCatalogSource({ installationId, definitions: catalog.definitions, readJobs: inventory, now, cacheMs: 1000, timeoutMs: Math.min(2000, Math.max(1, (input.deadlineAtMs ?? now() + 2000) - now())) }), snapshot = await read({ installationId, typeIds: ['routines'] }), raw = snapshot.sources.routines, view = normalizeWidgetSource('routines', raw, { now: now() });
        return proof(input, view.sourceVerified ? 'pass' : 'fail', view.sourceVerified ? 'routine-source-readable' : 'routine-source-incomplete', { observedAt: raw?.observedAt, complete: raw?.routineDetails?.complete, total: raw?.routineDetails?.totalJobs, enabled: raw?.routineDetails?.enabledJobs }, now);
    }
    catch {
        return proof(input, 'unknown', 'routine-source-read-unconfirmed', { databaseConfigured: true }, now);
    } };
    const documentCheck = async (input) => {
        assertScope(input, documentBinding);
        try {
            const current = safeFile(receiptPath, 300000), evidence = safeFile(reconciliationPath, 32000), record = JSON.parse(evidence.data.toString('utf8')), empty = hash(Buffer.alloc(0)), original404 = record.sourcePath === receiptPath && record.sourceSize === 0 && record.originalSha256 === empty && record.googleRead?.messageId === historicalReceipt.receiptId && record.googleRead?.method === 'messages.get/full/read-only' && record.googleRead?.httpStatus === 404 && record.googleRead?.reason === 'notFound' && record.mailChanged === false && record.sourceRecordChanged === false && record.classificationInvented === false;
            if (current.stat.size === 0 && original404)
                return proof(input, 'blocked', 'historical-original-receipt-unrecoverable', { receiptSha256: current.digest, reconciliationSha256: evidence.digest, sourceRead: 'recorded-gmail-message-404' }, now, { kind: 'history-unrecoverable', reference: 'receipt-' + hash({ receiptId: historicalReceipt.receiptId, evidence: evidence.digest }).slice(0, 48) });
            if (current.stat.size === 0)
                return proof(input, 'unknown', 'empty-receipt-without-matching-source-proof', { receiptSha256: current.digest, reconciliationSha256: evidence.digest }, now);
            const receipt = JSON.parse(current.data.toString('utf8')), valid = receipt.account === account && receipt.sourceMessageId === historicalReceipt.receiptId && typeof receipt.classification === 'string' && !!receipt.classification.trim();
            if (!valid)
                return proof(input, 'unknown', 'restored-receipt-scope-unconfirmed', { receiptSha256: current.digest }, now);
            const matched = verifyRecoveredReceipt ? await verifyRecoveredReceipt({ installationId, receiptId: historicalReceipt.receiptId, sha256: current.digest, deadlineAtMs: input.deadlineAtMs }) : null;
            const qualified = matched?.installationId === installationId && matched.receiptId === historicalReceipt.receiptId && matched.sha256 === current.digest && matched.originalSourceMatched === true && token(matched.reference);
            return proof(input, qualified ? 'pass' : 'unknown', qualified ? 'original-receipt-recovered-from-approved-source' : 'restored-receipt-original-source-unconfirmed', { receiptSha256: current.digest, sourceReference: qualified ? matched.reference : null }, now);
        }
        catch {
            return proof(input, 'unknown', 'document-receipt-read-unconfirmed', { expectedReceiptId: historicalReceipt.receiptId }, now);
        }
    };
    const functions = [{ ...routineBinding, id: routineBinding.functionId, label: 'Business routine records', partnerLabel: 'Office operating partner', capabilityVersion: 'native-routine-read-v1', maxAgeMs: 300000, check: routineCheck }, { ...documentBinding, id: documentBinding.functionId, label: 'Historical document record', partnerLabel: 'Office operating partner', capabilityVersion: 'historical-original-receipt-v1', maxAgeMs: 300000, check: documentCheck }].map(({ functionId, installationId, ...fn }) => fn);
    return { functions, invoke, notifyAssigned: retainedAgent.notifyAssigned, remindAssigned: retainedAgent.remindAssigned, reconcileAdmission: retainedAgent.reconcileAdmission, now, maxFunctionsPerTick: 2, timeoutMs: 8000 };
}
/** Reuse the generic engine exactly; root may instead inject options into its reviewed core factory. */
export function createNativePortalRecovery({ db, portalConfig, origin, ...options }) { const bound = createNativePortalRecoveryOptions({ portalConfig, ...options }), recovery = createPortalOperatorRecovery({ db, installationId: portalConfig.installationId, owners: portalConfig.owners, readers: portalConfig.readers ?? [], ...bound }); return { recovery, operatorRecovery: bound, handle: (req, res, actor) => portalOperatorRecoveryHttp(req, res, recovery, actor, origin) }; }
/** Native operation deadlines are enforced by the existing bounded executor, not another timer. */
export function nativeRecoveryDeadlineExecutor(executeBounded) { if (typeof executeBounded !== 'function')
    fail('Use the existing native bounded executor'); return (callback, input, { timeoutMs }) => { if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000)
    fail('Invalid native operation deadline'); return executeBounded(callback, { ...input, deadlineAtMs: Date.now() + timeoutMs }, { timeoutMs }); }; }
export class NativeRetainedOperator {
    constructor({ installationId, assignedActor, agentId, sessionKey, expectedSessionId, requestGateway, now = Date.now } = {}) {
        this.installationId = installationId;
        this.assignedActor = assignedActor;
        this.agentId = agentId;
        this.sessionKey = sessionKey;
        this.expectedSessionId = expectedSessionId;
        this.requestGateway = requestGateway;
        this.now = now;
        this.describe = this.describe.bind(this);
        this.send = this.send.bind(this);
        this.reconcileAdmission = this.reconcileAdmission.bind(this);
        if (![this.installationId, this.assignedActor, this.agentId, this.expectedSessionId].every(token) || this.sessionKey !== `agent:${this.agentId}:portal-connections:${this.installationId}` || typeof this.requestGateway !== 'function')
            fail('Explicit retained native session binding required');
        this.scope = input => { if (input.installationId !== this.installationId || input.assignedActor !== this.assignedActor || !token(input.originalRequestId ?? input.requestId))
            fail('Retained operator request scope mismatch'); };
        this.remaining = input => { const budget = (input.deadlineAtMs ?? this.now() + 6000) - this.now(); if (!Number.isFinite(budget) || budget < 1)
            fail('Original operator deadline elapsed'); return Math.min(6000, Math.floor(budget)); };
        this.notifyAssigned = this.send;
        this.remindAssigned = async (input) => { if (!token(input.retainedReference))
            fail('No verified retained operator reference'); return this.send(input); };
    }
    async describe(input) { const value = await this.requestGateway('sessions.describe', { key: this.sessionKey, agentId: this.agentId, includeDerivedTitles: false, includeLastMessage: false }, { timeoutMs: this.remaining(input), expectFinal: false }); if (value?.session?.key !== this.sessionKey || value.session.agentId !== this.agentId || value.session.sessionId !== this.expectedSessionId)
        fail('Original retained session identity changed'); return value.session; }
    async send(input) { this.scope(input); if (!token(input.incidentId))
        fail('Original incident identity required'); const entry = await this.describe(input), originalId = input.originalRequestId ?? input.requestId; const result = await this.requestGateway('agent', { agentId: this.agentId, sessionKey: this.sessionKey, sessionId: this.expectedSessionId, createSessionIfMissing: false, expectedExistingSessionId: this.expectedSessionId, ...entry.lifecycleRevision !== undefined ? { expectedExistingSessionLifecycleRevision: entry.lifecycleRevision } : {}, message: 'Continue the existing assigned technical incident ' + input.incidentId + '. Reconcile its original evidence and effects before safe repair. Use the same retained work owner. A recorded historical empty receipt or missing original is not permission to retry a model, invent a record, resend mail, create a booking, change credentials or change schedules. Preserve the original blocker and independently check the failed function. Reference: ' + originalId, idempotencyKey: originalId, deliver: false, channel: 'webchat' }, { timeoutMs: this.remaining(input), expectFinal: false }); if (!['accepted', 'ok'].includes(result?.status) || result.runId !== originalId)
        fail('Retained operator admission not proven'); return { accepted: true, reference: result.runId, phase: 'queued' }; }
    async reconcileAdmission(input) {
        this.scope(input);
        await this.describe(input);
        const originalId = input.originalRequestId ?? input.requestId, value = await this.requestGateway('agent.wait', { runId: originalId, timeoutMs: 0 }, { timeoutMs: this.remaining(input), expectFinal: false });
        if (value?.runId !== originalId)
            return null;
        // A timeout means no terminal answer was returned; it NEVER proves not-started.
        // A terminal reply does not prove current progress. Keep the original admission
        // uncertain rather than turning an old blocked/error result into 'queued'.
        if (['running', 'queued', 'waiting'].includes(value.livenessState) && !['ok', 'error', 'blocked', 'cancelled'].includes(value.status))
            return { accepted: true, reference: originalId, phase: value.livenessState === 'running' ? 'working' : 'queued' };
        return null;
    }
}
/** Installed read-only/agent schemas: sessions.describe; agent.wait0; agent existing-session preconditions. */
export function createNativeRetainedOperator({ installationId, assignedActor, agentId, sessionKey, expectedSessionId, requestGateway, now = Date.now } = {}) {
    return new NativeRetainedOperator(arguments[0]);
}
/** Native Gateway transport: fixed installed operations, current protected local auth, no auth copy. */
export function createNativeRecoveryGateway({ rpcModule, configPath, call = null, loadConfig = null } = {}) {
    if (!isAbsolute(rpcModule ?? '') || !isAbsolute(configPath ?? '') || call !== null && typeof call !== 'function' || loadConfig !== null && typeof loadConfig !== 'function')
        fail('Explicit native Gateway binding required');
    const allowed = new Set(['sessions.describe', 'agent.wait', 'agent']);
    return async (method, payload, { timeoutMs = 6000, expectFinal = false } = {}) => {
        if (!allowed.has(method) || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 6000 || expectFinal !== false)
            fail('Native recovery Gateway operation refused');
        const config = loadConfig ? loadConfig() : JSON.parse(readFileSync(configPath, 'utf8')), gateway = config.gateway, auth = gateway?.auth, port = gateway?.port ?? 18789, trusted = auth?.mode === 'trusted-proxy';
        if (gateway?.mode === 'remote' || !Number.isInteger(port) || port < 1 || port > 65535 || trusted && (gateway.bind !== 'loopback' || !auth.password) || !trusted && !auth?.token)
            fail('Approved local operating-partner route unavailable');
        const invoke = call ?? (await import(rpcModule)).callGatewayFromCli, url = `ws://127.0.0.1:${port}`;
        return invoke(method, { config, ...trusted ? { url, expectUrl: url, password: auth.password } : {}, json: true, timeout: String(timeoutMs) }, payload, { progress: false, deviceIdentity: null, expectFinal: false, clientName: 'gateway-client', mode: 'backend', requireLocalBackendSharedAuth: !trusted, useStoredDeviceAuth: false, sharedStateMode: 'read-only', scopes: method === 'agent' ? ['operator.admin', 'operator.read', 'operator.write'] : ['operator.read'] });
    };
}
