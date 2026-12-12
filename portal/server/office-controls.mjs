import { createHash } from 'node:crypto';
const APP_SCHEMA = 'portal.office.app-operation.v1';
const REQUEST_SCHEMA = 'portal.office.operation-request.v1';
const RECEIPT_SCHEMA = 'portal.office.operation-receipt.v1';
const operations = new Set(['schedule.preview', 'schedule.status']);
const receiptStatuses = new Set(['running', 'outcome_unknown', 'verified', 'denied']);
const sourceStates = new Set(['proposed', 'pilot', 'enabled', 'paused', 'blocked', 'retired', 'ready', 'running', 'waiting', 'failed', 'verified', 'accepted', 'resolved', 'unknown']);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha256 = /^sha256:[a-f0-9]{64}$/;
const timePattern = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/;
const text = (value, max = 256) => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value, allowed, required = allowed) => object(value) && Object.keys(value).every(key => allowed.includes(key)) && required.every(key => Object.hasOwn(value, key));
const validTime = value => typeof value === 'string' && timePattern.test(value) && Number.isFinite(Date.parse(value));
const refKey = value => JSON.stringify(['domain', 'environment', 'tenant', 'kind', 'id'].map(key => value?.[key]));
export class OfficeControlService {
    constructor({ readSnapshot, dispatch, owner, scheduleRef, now = () => Date.now() }) {
        this.readSnapshot = readSnapshot;
        this.dispatch = dispatch;
        this.owner = owner;
        this.scheduleRef = scheduleRef;
        this.now = now;
        this.operationError = this.operationError.bind(this);
        this.validateClientRequest = this.validateClientRequest.bind(this);
        this.currentSchedule = this.currentSchedule.bind(this);
        this.makeSourceRequest = this.makeSourceRequest.bind(this);
        this.requestDigest = this.requestDigest.bind(this);
        this.validateRef = this.validateRef.bind(this);
        this.validateScheduler = this.validateScheduler.bind(this);
        this.validateOfficeReceipt = this.validateOfficeReceipt.bind(this);
        this.parseSourceResponse = this.parseSourceResponse.bind(this);
        this.consume = this.consume.bind(this);
        if (!this.scheduleRef || !['domain', 'environment', 'tenant', 'kind', 'id'].every(k => text(this.scheduleRef[k])) || this.scheduleRef.kind !== 'schedule' || !text(this.owner))
            throw Error('Explicit schedule and owner binding required');
        this.officeScheduleRef = Object.freeze({ ...this.scheduleRef });
        this.sameRef = (a, b = this.officeScheduleRef) => refKey(a) === refKey(b);
        this.canonical = value => Array.isArray(value)
            ? `[${value.map(this.canonical).join(',')}]`
            : object(value)
                ? `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${this.canonical(value[key])}`).join(',')}}`
                : JSON.stringify(value);
        if (typeof this.readSnapshot !== 'function' || typeof this.dispatch !== 'function')
            throw Error('Office consumer dependencies required');
    }
    operationError(code, message, status) {
        return { status, body: { schema: 'portal.office.app-operation-result.v1', state: code, error: message } };
    }
    validateClientRequest(value) {
        const fields = ['schema', 'operation', 'target_ref', 'expected_revision', 'request_id', 'requested_at'];
        if (!exactKeys(value, fields) || value.schema !== APP_SCHEMA || !operations.has(value.operation) || !this.sameRef(value.target_ref) || !text(value.expected_revision, 128) || !uuid.test(value.request_id) || !validTime(value.requested_at))
            throw Error('invalid_request');
        return value;
    }
    currentSchedule(snapshot, now) {
        if (!snapshot?.available || snapshot.stale === true || !Array.isArray(snapshot.projections))
            throw Error('source_unavailable');
        const matches = snapshot.projections.filter(item => this.sameRef(item.source_ref));
        if (matches.length !== 1)
            throw Error('source_unavailable');
        const schedule = matches[0];
        if (schedule.schema !== 'portal.office.projection.v1' || schedule.freshness !== 'fresh' || !validTime(schedule.observed_at) || !validTime(schedule.expires_at) || now < Date.parse(schedule.observed_at) || now >= Date.parse(schedule.expires_at) || !text(schedule.source_revision, 128) || !text(schedule.correlation_id, 128))
            throw Error('source_unavailable');
        return schedule;
    }
    makeSourceRequest(clientRequest, schedule) {
        return {
            schema: REQUEST_SCHEMA,
            operation: clientRequest.operation,
            target_ref: { ...this.officeScheduleRef },
            expected_revision: clientRequest.expected_revision,
            correlation_id: schedule.correlation_id,
            idempotency_key: `simplylucy-app:${clientRequest.operation}:${clientRequest.request_id}`,
            requested_at: clientRequest.requested_at
        };
    }
    requestDigest(request) {
        return `sha256:${createHash('sha256').update(this.canonical(request)).digest('hex')}`;
    }
    validateRef(value, kind) {
        const fields = ['domain', 'environment', 'tenant', 'kind', 'id'];
        if (!exactKeys(value, fields) || value.domain !== this.officeScheduleRef.domain || value.environment !== this.officeScheduleRef.environment || value.tenant !== this.officeScheduleRef.tenant || value.kind !== kind || !text(value.id, 128))
            throw Error('invalid_receipt_ref');
        if (kind === 'schedule' && value.id !== this.officeScheduleRef.id)
            throw Error('invalid_receipt_ref');
        if (kind === 'receipt' && !uuid.test(value.id))
            throw Error('invalid_receipt_ref');
    }
    validateScheduler(value, preview) {
        const previewFields = ['task_name', 'target_node', 'cadence', 'timezone', 'overlap', 'execution_limit_minutes', 'runner'];
        if (preview) {
            if (!exactKeys(value, previewFields) || !previewFields.filter(key => key !== 'execution_limit_minutes').every(key => text(value[key], 256)) || !Number.isInteger(value.execution_limit_minutes) || value.execution_limit_minutes < 1 || value.execution_limit_minutes > 1440)
                throw Error('invalid_receipt_result');
            return;
        }
        if (!object(value) || typeof value.exists !== 'boolean' || typeof value.enabled !== 'boolean')
            throw Error('invalid_receipt_result');
        const fields = value.exists ? ['exists', 'enabled', 'state', 'last_run', 'last_result', 'next_run'] : ['exists', 'enabled'];
        if (!exactKeys(value, fields) || (value.exists && (!text(value.state, 64) || !validTime(value.last_run) || !validTime(value.next_run) || !Number.isInteger(value.last_result))))
            throw Error('invalid_receipt_result');
    }
    validateOfficeReceipt(value, request) {
        const base = ['schema', 'receipt_ref', 'target_ref', 'operation', 'actor_ref', 'delegation_ref', 'correlation_id', 'idempotency_scope', 'idempotency_key', 'request_digest', 'status', 'observed_source_revision', 'recorded_at'];
        const allowed = [...base, 'reason', 'result', 'resulting_source_revision'];
        if (!exactKeys(value, allowed, base) || value.schema !== RECEIPT_SCHEMA || !receiptStatuses.has(value.status))
            throw Error('unsupported_receipt');
        this.validateRef(value.receipt_ref, 'receipt');
        this.validateRef(value.target_ref, 'schedule');
        if (value.operation !== request.operation || value.correlation_id !== request.correlation_id || value.idempotency_key !== request.idempotency_key || value.request_digest !== this.requestDigest(request))
            throw Error('receipt_request_mismatch');
        if (value.actor_ref !== this.officeScheduleRef.tenant || !text(value.delegation_ref, 128) || !text(value.observed_source_revision, 128) || !validTime(value.recorded_at) || !sha256.test(value.request_digest))
            throw Error('invalid_receipt');
        const expectedScope = `${value.actor_ref}|${this.officeScheduleRef.tenant}|${request.operation}|${Object.values(this.officeScheduleRef).join('|')}|${request.idempotency_key}`;
        if (value.idempotency_scope !== expectedScope)
            throw Error('receipt_scope_mismatch');
        if (value.reason !== undefined && !text(value.reason, 128))
            throw Error('invalid_receipt');
        if (value.status === 'verified') {
            if (!Object.hasOwn(value, 'result') || !text(value.resulting_source_revision, 128) || value.reason !== undefined || !exactKeys(value, allowed, [...base, 'result', 'resulting_source_revision']))
                throw Error('invalid_receipt');
            if (request.operation === 'schedule.preview') {
                if (!exactKeys(value.result, ['preview', 'activation_ready']) || typeof value.result.activation_ready !== 'boolean')
                    throw Error('invalid_receipt_result');
                this.validateScheduler(value.result.preview, true);
            }
            else {
                if (!exactKeys(value.result, ['scheduler', 'source_state']) || !sourceStates.has(value.result.source_state))
                    throw Error('invalid_receipt_result');
                this.validateScheduler(value.result.scheduler, false);
            }
        }
        else if (value.result !== undefined || value.resulting_source_revision !== undefined)
            throw Error('invalid_receipt');
        return value;
    }
    parseSourceResponse(value, request) {
        if (!exactKeys(value, ['http', 'body']) || !Number.isInteger(value.http) || !object(value.body))
            throw Error('malformed_source_response');
        if (value.body.schema === RECEIPT_SCHEMA) {
            const receipt = this.validateOfficeReceipt(value.body, request);
            const statuses = { verified: [200], denied: [200, 409], running: [200], outcome_unknown: [200, 503] };
            if (!statuses[receipt.status].includes(value.http))
                throw Error('malformed_source_response');
            return { receipt };
        }
        if (exactKeys(value.body, ['error']) && ({ invalid_request: 400, not_authorized: 403, idempotency_conflict: 409 })[value.body.error] === value.http)
            return { sourceError: value.body.error };
        throw Error('malformed_source_response');
    }
    async consume({ actor, body }) {
        if (actor !== this.owner)
            return this.operationError('denied', 'Office controls are not authorized for this operator.', 403);
        let clientRequest;
        try {
            clientRequest = this.validateClientRequest(body);
        }
        catch {
            return this.operationError('invalid_request', 'The office operation request is invalid.', 400);
        }
        let schedule;
        try {
            schedule = this.currentSchedule(this.readSnapshot(), this.now());
        }
        catch {
            return this.operationError('unavailable', 'The current office schedule source is unavailable. No operation was sent.', 503);
        }
        if (clientRequest.expected_revision !== schedule.source_revision)
            return this.operationError('stale_revision', 'The schedule changed. Refresh before requesting another source operation.', 409);
        const request = this.makeSourceRequest(clientRequest, schedule);
        let raw;
        try {
            raw = await this.dispatch(request);
        }
        catch (error) {
            if (error?.code === 'producer_unavailable')
                return this.operationError('unavailable', 'The office producer is disconnected. No success was recorded.', 503);
            return { status: 202, body: { schema: 'portal.office.app-operation-result.v1', state: 'outcome_unknown', error: 'The source response is uncertain. Reconcile this same request; do not create a replacement.', request: clientRequest } };
        }
        let parsed;
        try {
            parsed = this.parseSourceResponse(raw, request);
        }
        catch {
            return { status: 202, body: { schema: 'portal.office.app-operation-result.v1', state: 'outcome_unknown', error: 'The source returned a malformed or unsupported receipt. No success was recorded; reconcile this same request.', request: clientRequest } };
        }
        if (parsed.sourceError) {
            const states = { invalid_request: ['denied', 400], not_authorized: ['denied', 403], idempotency_conflict: ['conflict', 409] };
            const [state, status] = states[parsed.sourceError];
            return this.operationError(state, parsed.sourceError === 'not_authorized' ? 'The source denied current authority.' : parsed.sourceError === 'idempotency_conflict' ? 'The source rejected a conflicting duplicate request.' : 'The source rejected the operation request.', status);
        }
        const receipt = parsed.receipt;
        const state = receipt.status === 'verified' ? 'verified' : receipt.status === 'denied' ? 'denied' : 'outcome_unknown';
        return { status: state === 'verified' ? 200 : state === 'denied' ? 409 : 202, body: { schema: 'portal.office.app-operation-result.v1', state, receipt, ...(state === 'outcome_unknown' ? { request: clientRequest } : {}) } };
    }
}
export function createOfficeControlConsumer({ readSnapshot, dispatch, owner, scheduleRef, now = () => Date.now() }) {
    return new OfficeControlService(arguments[0]);
}
export class OfficeGatewayDispatch {
    constructor({ dispatch } = {}) { if (typeof dispatch !== 'function')
        throw Error('An existing admitted office dispatch owner is required'); this.dispatch = dispatch; this.execute = this.execute.bind(this); }
    execute(request) { return this.dispatch(structuredClone(request)); }
}
export function createOpenClawOfficeDispatch(options) { return new OfficeGatewayDispatch(options).execute; }
