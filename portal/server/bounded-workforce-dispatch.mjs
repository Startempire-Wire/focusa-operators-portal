import { WORKFORCE_TEMPLATES } from '../shared/workforce-contract.mjs';
import { canReadWorkforceIntent } from '../shared/workforce-supervision.mjs';
import { compileBoundedWorkforceAssignment, validateWorkforceAssignment, workforceAssignmentEqual } from '../shared/workforce-assignment.mjs';
/** Private installation binding: existing bounded dispatcher owns execution and receipts. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const hash = v => createHash('sha256').update(v).digest('hex');
const failure = (status, message) => Object.assign(Error(message), { status });
export class BoundedWorkforceDispatcher {
    constructor({ binding, invokeOwner, readTargets = () => ({ targets: [] }) } = {}) {
        this.binding = binding;
        this.invokeOwner = invokeOwner;
        this.readTargets = readTargets;
        this.invoke = this.invoke.bind(this);
        this.jobId = this.jobId.bind(this);
        this.status = this.status.bind(this);
        this.executeDispatch = this.executeDispatch.bind(this);
        if (!this.binding || typeof this.binding.installationId !== 'string' || !Array.isArray(this.binding.allowedActors) || !this.binding.allowedActors.length || !this.binding.dispatchOwners || !this.binding.delegations || !this.binding.policyRefs || typeof this.binding.stateRoot !== 'string' || !this.binding.stateRoot.startsWith('/') || typeof this.binding.intentRoot !== 'string' || !this.binding.intentRoot.startsWith('/') || typeof this.invokeOwner !== 'function')
            throw Error('Explicit dispatcher identity, paths, authority, policy and invocation owner required');
        this.binding = structuredClone(this.binding);
        this.root = this.binding.stateRoot;
        this.requests = this.binding.intentRoot;
        this.intentPath = (installationId, actor, requestId) => this.requests + '/' + hash(JSON.stringify([installationId, actor, requestId])) + '.json';
        this.live = new Map();
        this.execute = this.executeDispatch;
    }
    async invoke(action, value, controlFile = null) { return this.invokeOwner(action, value, controlFile); }
    jobId(intent) { return hash(intent.dispatchOwner + '\0' + intent.dispatchRequestId).slice(0, 32); }
    async status(intent) {
        const id = this.jobId(intent);
        let value = null;
        // Status uses only this original dispatch, never a new submit.
        if (existsSync(this.root + '/' + id + '.manifest.json')) {
            try {
                value = await this.invoke('status', id);
            }
            catch { }
        }
        const sourceReadVerified = WORKFORCE_TEMPLATES.some(t=>t.id===intent.templateId&&t.contextRequired) ? !!(value?.native?.attachmentId&&value?.native?.sourceId&&value?.native?.contextId===intent.contextId&&value?.activity?.some(e=>e.type==='tool_execution_end'&&e.toolName==='focusa_context_sources_list'&&e.state==='completed')) : !value?.native || value?.activity?.some(e => e.type === 'tool_execution_end' && e.toolName === 'focusa_context_sources_list' && e.state === 'completed'), assignmentState = value?.state === 'complete' && !sourceReadVerified ? 'blocked' : value?.state ?? 'outcome_unknown';
        let targets = { targets: [] };
        if (intent.contextId)
            try {
                const approved = await this.readTargets({ actor: intent.actor, installationId: intent.installationId, sourceKind: 'business-preparation', contextId: intent.contextId, templateId: intent.templateId });
                targets = { targets: approved.targets, ...approved.workDescription ? { workDescription: approved.workDescription } : {} };
            }
            catch { }
        const packet = intent.compiledPacket, workspace = { ...targets, schema: 'portal-worker-workspace.v1', installationId: intent.installationId, requestId: intent.requestId, originActor: intent.actor, route: value?.route ?? 'unknown', template: { id: intent.templateId, name: packet?.role?.profileName ?? intent.templateId, version: null, sourceRevision: packet?.role?.lineage?.revision ?? null }, context: intent.contextSummary ?? null, model: value?.model ?? null, tools: value?.tools ?? [], budgets: value?.budgets ?? null, usage: value?.usage ?? null, activity: value?.activity ?? [], native: value?.native ?? null, controls: value?.controls ?? { canSteer: false, canCancel: !!value && !['complete', 'failed', 'cancelled', 'timed_out', 'outcome_unknown'].includes(value.state) }, controlReceipts: value?.controlReceipts ?? [], updatedAt: value?.updatedAt ?? intent.submittedAt, startedAt: value?.startedAt ?? null };
        return { requestId: intent.requestId, contextId: intent.contextId ?? null, originActor: intent.actor, delegatedOwner: intent.dispatchOwner, workspace, templateId: intent.templateId, task: intent.task, details: intent.assignment ?? null, packetSummary: intent.compiledPacket ? { role: intent.compiledPacket.role.profileName, supervisor: 'Operating partner', tools: intent.compiledPacket.authority_binding.tools, executionLifespan: 'Job-bounded', acceptanceCriteria: intent.compiledPacket.acceptance.criteria } : null, state: assignmentState, executionState: value?.state ?? 'outcome_unknown', sourceReadVerified, jobId: id, updatedAt: value?.updatedAt ?? intent.submittedAt, result: assignmentState === 'complete' && typeof value.result === 'string' ? value.result : null, sourceLabel: 'Bounded cloud worker', coverage: 'Worker execution and draft result only. No business completion or website change is implied.' };
    }
    async executeDispatch(input) {
        const { actor, installationId, operation } = input;
        if (!this.binding.allowedActors.includes(actor) || installationId !== this.binding.installationId)
            throw failure(403, 'Worker assignments are not available for this account.');
        mkdirSync(this.requests, { mode: 0o700, recursive: true });
        if (operation === 'list') {
            const files = readdirSync(this.requests).filter(n => /^[a-f0-9]{64}\.json$/.test(n));
            if (files.length > 1000)
                throw failure(503, 'Earlier assignments need checking before another can start.');
            const intents = files.map(n => { try {
                return JSON.parse(readFileSync(this.requests + '/' + n, 'utf8'));
            }
            catch {
                return null;
            } }).filter(i => canReadWorkforceIntent({ actor, installationId, intent: i, delegations: this.binding.delegations })).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 20);
            return Promise.all(intents.map(this.status));
        }
        const lookupActor = input.originActor ?? actor;
        if (lookupActor !== actor && !(this.binding.delegations[actor]?.includes(lookupActor) === true))
            throw failure(403, 'This worker is not assigned to your supervision.');
        const file = this.intentPath(installationId, lookupActor, input.requestId);
        let intent = null;
        try {
            intent = JSON.parse(readFileSync(file, 'utf8'));
        }
        catch (error) {
            if (error.code !== 'ENOENT')
                throw error;
        }
        if (intent && (intent.installationId !== installationId || intent.actor !== lookupActor || intent.requestId !== input.requestId))
            throw failure(409, 'The original assignment could not be matched.');
        if (intent && !canReadWorkforceIntent({ actor, installationId, intent, delegations: this.binding.delegations }))
            throw failure(403, 'This worker is not assigned to your supervision.');
        if (operation === 'assignment')
            return intent ? this.status(intent) : null;
        if (operation === 'steer') {
            if (!intent)
                return null;
            const current = await this.status(intent), old = current.workspace.controlReceipts.find(c => c.controlRequestId === input.controlRequestId);
            if (old) {
                if (old.text !== input.text)
                    throw failure(409, 'This control reference already belongs to another instruction.');
                return { ...current, controlReceipt: old };
            }
            if (!current.workspace.controls.canSteer)
                return { ...current, controlReceipt: { controlRequestId: input.controlRequestId, operation: 'steer', state: 'rejected', at: new Date().toISOString(), reason: 'The original session cannot accept steering now.' } };
            const controlFile = file.replace(/\.json$/, '') + '-control-' + hash(input.controlRequestId) + '.json', control = { controlRequestId: input.controlRequestId, text: input.text };
            if (existsSync(controlFile)) {
                const saved = JSON.parse(readFileSync(controlFile, 'utf8'));
                if (saved.controlRequestId !== control.controlRequestId || saved.text !== control.text)
                    throw failure(409, 'This control reference already belongs to another instruction.');
                return { ...current, controlReceipt: { controlRequestId: input.controlRequestId, operation: 'steer', state: 'uncertain', at: new Date().toISOString(), reason: 'The original delivery is being reconciled; it has not been sent again.' } };
            }
            writeFileSync(controlFile, JSON.stringify(control), { flag: 'wx', mode: 0o600 });
            try {
                const value = await this.invoke('steer', this.jobId(intent), controlFile);
                return { ...await this.status(intent), controlReceipt: value.controlReceipt };
            }
            catch {
                return { ...await this.status(intent), controlReceipt: { controlRequestId: input.controlRequestId, operation: 'steer', state: 'uncertain', at: new Date().toISOString(), reason: 'The original delivery was not confirmed; it has not been sent again.' } };
            }
        }
        if (operation === 'cancel') {
            if (!intent)
                return null;
            const id = this.jobId(intent);
            if (existsSync(this.root + '/' + id + '.manifest.json'))
                await this.invoke('cancel', id);
            return { ...await this.status(intent), cancellationRequested: true };
        }
        if (operation !== 'assign')
            throw failure(400, 'Use a supported worker action.');
        if (intent) {
            if (intent.task !== input.task || intent.templateId !== input.templateId || (intent.contextId ?? null) !== (input.contextId ?? null) || !workforceAssignmentEqual(intent.assignment, input.assignment))
                throw failure(409, 'This reference already belongs to a different assignment.');
            return this.status(intent);
        }
        if (this.live.has(file))
            return this.live.get(file);
        const task = async () => {
            intent = { schema: 'portal-worker-original-intent.v1', installationId, actor, requestId: input.requestId, templateId: input.templateId, contextId: input.contextId ?? null, contextSummary: input.resolvedContext ? { id: input.resolvedContext.id, name: input.resolvedContext.name, observedAt: input.resolvedContext.observedAt, coverage: input.resolvedContext.coverage, sourceState: input.resolvedContext.state } : null, task: input.task, assignment: validateWorkforceAssignment(input.assignment), submittedAt: new Date().toISOString(), dispatchOwner: this.binding.dispatchOwners[actor] ?? actor, dispatchRequestId: 'workforce-' + hash(JSON.stringify([installationId, actor, input.requestId])).slice(0, 48) };
            intent.compiledPacket = compileBoundedWorkforceAssignment({ ...intent, bindings: { ...this.binding.policyRefs, installationId, actor, originalIntentRef: 'file://' + file } });
            // Exclusive immutable intent is written before possible transmission. A crash or
            // lost reply cannot replay dispatch; status reconciles the original native ID.
            try {
                writeFileSync(file, JSON.stringify(intent), { flag: 'wx', mode: 0o600 });
            }
            catch (error) {
                if (error.code !== 'EEXIST')
                    throw error;
                const original = JSON.parse(readFileSync(file, 'utf8'));
                if (original.task !== input.task || original.templateId !== input.templateId || (original.contextId ?? null) !== (input.contextId ?? null) || !workforceAssignmentEqual(original.assignment, input.assignment))
                    throw failure(409, 'This reference already belongs to a different assignment.');
                return this.status(original);
            }
            const requestFile = this.requests + '/' + hash(JSON.stringify([installationId, actor, input.requestId])) + '.dispatch.json';
            const business = WORKFORCE_TEMPLATES.some(t => t.id === input.templateId && t.contextRequired);
            if (business && (!input.resolvedContext || input.resolvedContext.id !== input.contextId))
                throw failure(403, 'The assigned business source context was not verified.');
            const taskContext = input.templateId === 'DOC-01' ? 'Draft a concise source-backed document for review. Do not save or publish it.' : 'Answer the assigned research question with dated source evidence and clear gaps.';
            const request = { requestId: intent.dispatchRequestId, owner: intent.dispatchOwner, toolPolicy: business ? 'native-business-context' : 'documents-only', ...(business ? { nativeBusiness: { originActor: actor, installationId, contextId: input.contextId, templateId: input.templateId }, assignment: intent.assignment } : {}), compiledAssignment: intent.compiledPacket, task: input.task, context: { sources: [{ path: 'SOVOS workforce catalogue ' + input.templateId + ' bounded read-draft specialization', text: taskContext + ' Approved documents only. No public-page fetching. No signed-in browsing, business writes, messages, website changes, scheduling, or additional children.', observedAt: intent.submittedAt }, ...(intent.assignment ? [{ path: 'Owner-provided assignment outcome and acceptance checks', text: JSON.stringify(intent.assignment), observedAt: intent.submittedAt }] : [])] } };
            writeFileSync(requestFile, JSON.stringify(request), { flag: 'wx', mode: 0o600 });
            try {
                await this.invoke('submit', requestFile);
            }
            catch {
                return this.status(intent);
            }
            return this.status(intent);
        };
        const pending = task();
        this.live.set(file, pending);
        try {
            return await pending;
        }
        finally {
            this.live.delete(file);
        }
    }
}
export function createBoundedWorkforceDispatcher({ binding, invokeOwner, readTargets = () => ({ targets: [] }) } = {}) {
    return new BoundedWorkforceDispatcher(arguments[0]);
}
