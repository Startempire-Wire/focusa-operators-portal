import { projectNativeLearning, projectNativeCalibration } from './native-learning-projection.mjs';
import { createHash } from 'node:crypto';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(v);
const plain = (v, max = 1000) => typeof v === 'string' && !!v.trim() && v.length <= max && !/[\x00-\x1f<>]/.test(v);
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const canonical = value => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const hash = value => createHash('sha256').update(canonical(value)).digest('hex');
const exact = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
const date = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v) && Number.isFinite(Date.parse(v));
const clone = value => structuredClone(value);
export function validatePredictionScope(scope) {
    if (!exact(scope, ['root_scope', 'continuity_id']) || !token(scope.continuity_id))
        fail(400, 'A verified project and workstream are required.');
    const root = scope.root_scope;
    if (!exact(root, ['scope_kind', 'scope_id', 'root_path', 'canonical_name', 'fingerprint']) || root.scope_kind !== 'project' || !plain(root.scope_id, 250) || !plain(root.root_path, 1000) || !plain(root.canonical_name, 250) || !plain(root.fingerprint, 250))
        fail(400, 'A verified project and workstream are required.');
    return clone(scope);
}
function facts(value, at) {
    if (!Array.isArray(value) || value.length < 1 || value.length > 20)
        fail(400, 'At least one dated source is required.');
    return value.map(f => { if (!exact(f, ['label', 'reference', 'observedAt']) || !plain(f.label, 180) || !(typeof f.reference === 'string' && /^[-A-Za-z0-9:._/]{1,500}$/.test(f.reference)) || !date(f.observedAt) || Date.parse(f.observedAt) > at)
        fail(400, 'Use a dated source reference, not private source content.'); return clone(f); });
}
export class PredictionHistory {
    constructor({ db, installationId, scope, owners, readers = [], authors = {}, outcomeActors = [], now = Date.now }) {
        this.db = db;
        this.installationId = installationId;
        this.scope = scope;
        this.owners = owners;
        this.readers = readers;
        this.authors = authors;
        this.outcomeActors = outcomeActors;
        this.now = now;
        this.projection = this.projection.bind(this);
        this.read = this.read.bind(this);
        this.append = this.append.bind(this);
        this.issue = this.issue.bind(this);
        this.recordOutcome = this.recordOutcome.bind(this);
        this.rateHelpfulness = this.rateHelpfulness.bind(this);
        this.eventPage = this.eventPage.bind(this);
        this.checkRequest = this.checkRequest.bind(this);
        this.currentCursor = this.currentCursor.bind(this);
        if (!token(this.installationId) || !Array.isArray(this.owners) || !this.owners.length || !Array.isArray(this.readers) || !Array.isArray(this.outcomeActors) || [...this.owners, ...this.readers, ...this.outcomeActors].some(v => !token(v)))
            throw Error('Explicit installation and actor bindings required');
        this.owners = [...this.owners];
        this.readers = [...this.readers];
        this.outcomeActors = [...this.outcomeActors];
        this.trustedScope = validatePredictionScope(this.scope);
        this.scopeHash = hash(this.trustedScope);
        this.bindings = clone(this.authors);
        for (const [actor, binding] of Object.entries(this.bindings))
            if (!token(actor) || !exact(binding, ['label']) || !plain(binding.label, 100))
                throw Error('Invalid trusted forecast author');
        this.canRead = actor => this.owners.includes(actor) || this.readers.includes(actor) || Object.hasOwn(this.bindings, actor) || this.outcomeActors.includes(actor);
        this.authorize = actor => { if (!this.canRead(actor))
            fail(403, 'This forecast history is not available for this account.'); };
        this.timestamp = () => { const n = this.now(); if (!Number.isSafeInteger(n) || n < 0)
            throw Error('Invalid clock'); return new Date(n).toISOString(); };
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_prediction_history_events(installation_id TEXT NOT NULL,scope_hash TEXT NOT NULL,sequence INTEGER NOT NULL,kind TEXT NOT NULL,prediction_id TEXT NOT NULL,actor TEXT NOT NULL,recorded_at TEXT NOT NULL,payload_json TEXT NOT NULL,PRIMARY KEY(installation_id,scope_hash,sequence));
 CREATE TABLE IF NOT EXISTS portal_prediction_history_requests(installation_id TEXT NOT NULL,scope_hash TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_sequence INTEGER NOT NULL,PRIMARY KEY(installation_id,scope_hash,actor,request_id));`);
        this.events = () => this.db.prepare('SELECT sequence,kind,prediction_id AS predictionId,recorded_at AS recordedAt,payload_json FROM portal_prediction_history_events WHERE installation_id=? AND scope_hash=? ORDER BY sequence').all(this.installationId, this.scopeHash).map(({ payload_json, ...row }) => ({ ...row, payload: JSON.parse(payload_json) }));
    }
    projection() {
        const rows = this.events(), items = new Map();
        for (const row of rows) {
            const p = row.payload;
            if (row.kind === 'issued')
                items.set(row.predictionId, { ...p, outcomes: [], helpfulness: [] });
            else {
                const item = items.get(row.predictionId);
                if (!item)
                    throw Error('History integrity check failed');
                item[row.kind === 'outcome' ? 'outcomes' : 'helpfulness'].push({ ...p, sequence: row.sequence, recordedAt: row.recordedAt });
            }
        }
        const predictions = [...items.values()].map(item => { const latest = item.outcomes.at(-1) ?? null; return { ...item, latestOutcome: latest, brierScore: latest?.result === 'yes' ? (1 - item.probability) ** 2 : latest?.result === 'no' ? item.probability ** 2 : null }; });
        const scored = predictions.filter(p => p.brierScore !== null), buckets = Array.from({ length: 5 }, (_, index) => { const group = scored.filter(p => Math.min(4, Math.floor(p.probability * 5)) === index); return { lower: index / 5, upper: (index + 1) / 5, count: group.length, meanProbability: group.length ? group.reduce((n, p) => n + p.probability, 0) / group.length : null, observedRate: group.length ? group.filter(p => p.latestOutcome.result === 'yes').length / group.length : null }; });
        return { predictions: predictions.reverse(), eventCursor: rows.at(-1)?.sequence ?? 0, accuracy: { scoredCount: scored.length, meanBrierScore: scored.length ? scored.reduce((n, p) => n + p.brierScore, 0) / scored.length : null, buckets, qualifier: 'Only recorded yes/no outcomes with dated evidence are scored. These are reviewer assessments, not independent provider verification. Lower probability error is better. Owner usefulness ratings do not affect this measure.' } };
    }
    read(actor) { this.authorize(actor); return { schema: 'portable-prediction-history.v1', installationId: this.installationId, saveScope: hash({ installationId: this.installationId, scopeHash: this.scopeHash, actor }), ...this.projection(), canRateHelpfulness: this.owners.includes(actor), canRecordOutcome: this.owners.includes(actor) || this.outcomeActors.includes(actor), canIssue: Object.hasOwn(this.bindings, actor), checkedAt: this.timestamp(), origin: 'local-history', focusaWritesEnabled: false }; }
    append(actor, kind, predictionId, input, requestId, validate, expectedSequence = null) {
        this.authorize(actor);
        if (expectedSequence !== null && (!Number.isSafeInteger(expectedSequence) || expectedSequence < 0))
            fail(400, 'Use the saved forecast sequence before preparing a change.');
        if (!token(predictionId) || !token(requestId))
            fail(400, 'Use the original request reference and forecast reference.');
        const digest = hash({ kind, predictionId, input });
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const existing = this.db.prepare('SELECT payload_hash,applied_sequence FROM portal_prediction_history_requests WHERE installation_id=? AND scope_hash=? AND actor=? AND request_id=?').get(this.installationId, this.scopeHash, actor, requestId);
            if (existing) {
                if (expectedSequence !== null && expectedSequence !== existing.applied_sequence - 1)
                    fail(409, 'This original forecast request belongs to a different saved sequence.');
                if (existing.payload_hash !== digest)
                    fail(409, 'This original request was already used for different content.');
                this.db.exec('COMMIT');
                return this.checkRequest(actor, requestId);
            }
            const state = this.projection();
            if (expectedSequence !== null && state.eventCursor !== expectedSequence)
                fail(409, 'Forecast history changed. Read it before preparing a new original change.');
            const at = this.timestamp(), payload = validate(state, at), sequence = state.eventCursor + 1;
            this.db.prepare('INSERT INTO portal_prediction_history_events VALUES(?,?,?,?,?,?,?,?)').run(this.installationId, this.scopeHash, sequence, kind, predictionId, actor, at, JSON.stringify(payload));
            this.db.prepare('INSERT INTO portal_prediction_history_requests VALUES(?,?,?,?,?,?)').run(this.installationId, this.scopeHash, actor, requestId, digest, sequence);
            this.db.exec('COMMIT');
            return { ...this.checkRequest(actor, requestId), duplicate: false };
        }
        catch (error) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw error;
        }
    }
    issue(actor, input, requestId, expectedSequence = null) {
        if (!Object.hasOwn(this.bindings, actor))
            fail(403, 'This account cannot issue forecasts.');
        if (!exact(input, ['id', 'seriesId', 'version', 'replacesId', 'target', 'checkDate', 'probability', 'recommendedAction', 'why', 'sourceFacts']) || !token(input.id) || !token(input.seriesId) || !Number.isSafeInteger(input.version) || input.version < 1 || input.replacesId !== undefined && !token(input.replacesId) || !plain(input.target, 600) || !date(input.checkDate) || typeof input.probability !== 'number' || !Number.isFinite(input.probability) || input.probability < 0 || input.probability > 1 || !plain(input.recommendedAction, 600) || !plain(input.why, 1000))
            fail(400, 'Use a specific forecast, check date, explicit probability and dated sources.');
        return this.append(actor, 'issued', input.id, input, requestId, (state, at) => {
            if (state.predictions.some(p => p.id === input.id))
                fail(409, 'The original forecast is preserved. Create a new version instead.');
            if (Date.parse(input.checkDate) <= Date.parse(at))
                fail(400, 'The forecast check date must be in the future when issued.');
            const series = state.predictions.filter(p => p.seriesId === input.seriesId), last = series.sort((a, b) => b.version - a.version)[0];
            if (!last && (input.version !== 1 || input.replacesId !== undefined) || last && (input.version !== last.version + 1 || input.replacesId !== last.id))
                fail(409, 'A new version must name and follow the latest original forecast.');
            return { ...clone(input), sourceFacts: facts(input.sourceFacts, Date.parse(at)), issueTime: at, authorLabel: this.bindings[actor].label, origin: 'local-history' };
        }, expectedSequence);
    }
    recordOutcome(actor, predictionId, input, requestId, expectedSequence = null) {
        if (!this.owners.includes(actor) && !this.outcomeActors.includes(actor))
            fail(403, 'This account cannot record forecast outcomes.');
        if (!exact(input, ['result', 'summary', 'observedAt', 'evidence']) || !['yes', 'no', 'not-clear', 'disputed'].includes(input.result) || !plain(input.summary, 1000) || !date(input.observedAt))
            fail(400, 'Record what happened separately from your opinion of the advice.');
        return this.append(actor, 'outcome', predictionId, input, requestId, (state, at) => { const prediction = state.predictions.find(p => p.id === predictionId); if (!prediction)
            fail(404, 'That forecast is not available.'); if (Date.parse(at) < Date.parse(prediction.checkDate) || Date.parse(input.observedAt) < Date.parse(prediction.checkDate) || Date.parse(input.observedAt) > Date.parse(at))
            fail(400, 'An outcome needs evidence checked on or after the forecast check date.'); const evidence = facts(input.evidence, Date.parse(at)); if (evidence.some(f => Date.parse(f.observedAt) < Date.parse(prediction.checkDate)))
            fail(400, 'Outcome evidence must be checked on or after the check date.'); return { ...clone(input), evidence, assessment: 'reviewer-recorded-outcome' }; }, expectedSequence);
    }
    rateHelpfulness(actor, predictionId, input, requestId, expectedSequence = null) {
        if (!this.owners.includes(actor))
            fail(403, 'Only a business owner can rate how useful advice was.');
        if (!exact(input, ['rating', 'comment']) || !Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5 || input.comment !== undefined && !plain(input.comment, 1000))
            fail(400, 'Choose a usefulness rating from one to five and an optional short note.');
        return this.append(actor, 'helpfulness', predictionId, input, requestId, state => { if (!state.predictions.some(p => p.id === predictionId))
            fail(404, 'That forecast is not available.'); return { ...clone(input), assessment: 'owner-opinion-not-accuracy' }; }, expectedSequence);
    }
    eventPage(actor, after = 0) { this.authorize(actor); if (!Number.isSafeInteger(after) || after < 0)
        fail(400, 'Use a valid saved update position.'); return this.events().filter(e => e.sequence > after).slice(0, 100).map(({ sequence, kind, predictionId, recordedAt }) => ({ sequence, kind, predictionId, recordedAt })); }
    checkRequest(actor, requestId) { this.authorize(actor); if (!token(requestId))
        fail(400, 'Use the original request reference.'); const row = this.db.prepare('SELECT payload_hash,applied_sequence FROM portal_prediction_history_requests WHERE installation_id=? AND scope_hash=? AND actor=? AND request_id=?').get(this.installationId, this.scopeHash, actor, requestId); if (!row)
        return null; const event = this.db.prepare('SELECT kind,actor,prediction_id AS predictionId FROM portal_prediction_history_events WHERE installation_id=? AND scope_hash=? AND sequence=?').get(this.installationId, this.scopeHash, row.applied_sequence); if (!event || event.actor !== actor || !Number.isSafeInteger(row.applied_sequence) || row.applied_sequence < 1)
        throw Error('Original request history is incomplete'); return { ...this.read(actor), duplicate: true, appliedSequence: row.applied_sequence, requestReceipt: { requestId, kind: event.kind, predictionId: event.predictionId, requestHash: row.payload_hash, saveScope: hash({ installationId: this.installationId, scopeHash: this.scopeHash, actor }), installationId: this.installationId, previousSequence: row.applied_sequence - 1, appliedSequence: row.applied_sequence } }; }
    currentCursor(actor) { this.authorize(actor); return this.db.prepare('SELECT COALESCE(MAX(sequence),0) n FROM portal_prediction_history_events WHERE installation_id=? AND scope_hash=?').get(this.installationId, this.scopeHash).n; }
}
/** Local forecast-history contract, not an impersonation of Focusa authority. */
export function createPredictionHistory({ db, installationId, scope, owners, readers = [], authors = {}, outcomeActors = [], now = Date.now }) {
    return new PredictionHistory(arguments[0]);
}
/** Exact supported Focusa read seam. No endpoint, project or actor comes from the browser. */
export function createFocusaPredictionReader({ installationId, scope, actors, transport }) {
    if (!token(installationId) || !Array.isArray(actors) || !actors.length || actors.some(a => !token(a)) || typeof transport !== 'function')
        throw Error('Trusted prediction-reader bindings required');
    const trusted = validatePredictionScope(scope);
    return { async recent(actor, { limit = 20 } = {}) {
            if (!actors.includes(actor))
                fail(403, 'Forecast source is not available for this account.');
            if (!Number.isInteger(limit) || limit < 1 || limit > 100)
                fail(400, 'Choose a bounded forecast history size.');
            const query = new URLSearchParams({ ...trusted.root_scope, continuity_id: trusted.continuity_id, limit: String(limit) });
            const response = await transport({ method: 'GET', path: '/v1/predictions/recent?' + query });
            if (!response || response.schema !== 'focusa.scoped_result.v1' || canonical(response.scope) !== canonical(trusted) || response.authority?.status !== 'canonical' || !Array.isArray(response.data?.predictions))
                fail(502, 'The forecast source did not confirm the expected business scope.');
            // Keep raw provider records server-side. Do not fill absent target/check-date/version fields.
            return { installationId, origin: 'focusa-scoped-read', records: clone(response.data.predictions), scopeVerified: true };
        } };
}
/** Installed 0.9.207 CLI read contract. `execute` is a trusted, bounded server process adapter. */
export function createFocusaPredictionCliReader({ installationId, scope, actors, binary, execute }) {
    if (!token(installationId) || !Array.isArray(actors) || !actors.length || actors.some(a => !token(a)) || typeof binary !== 'string' || !binary.startsWith('/') || /[\x00-\x1f]/.test(binary) || typeof execute !== 'function')
        throw Error('Trusted explicit CLI source bindings required');
    const trusted = validatePredictionScope(scope), allowed = [...actors];
    return { async recent(actor, { limit = 20 } = {}) {
            if (!allowed.includes(actor))
                fail(403, 'Forecast source is not available for this account.');
            if (!Number.isInteger(limit) || limit < 1 || limit > 100)
                fail(400, 'Choose a bounded forecast history size.');
            const identity = await execute({ file: binary, args: ['project', 'identity', '--project-root', trusted.root_scope.root_path, '--json'] });
            if (identity?.canonical !== true || identity.project_identity?.status !== 'verified' || canonical(identity.project_identity.scope_ref) !== canonical(trusted.root_scope))
                fail(502, 'The native project identity no longer matches the assigned forecast scope.');
            const request = { file: binary, args: ['predict', 'recent', '--project-root', trusted.root_scope.root_path, '--continuity-id', trusted.continuity_id, '--limit', String(limit), '--json'] };
            const result = await execute(request);
            // Verify native identity before fixed explicit-scope calls; CLI compatibility
            // reads are not a claim of a complete harness attachment or execution grant.
            if (!result || result.canonical !== true || result.status !== 'completed' || !Number.isSafeInteger(result.sequence) || result.sequence < 0 || !Array.isArray(result.predictions))
                fail(502, 'The installed forecast reader did not confirm a canonical result.');
            const ancillary = await Promise.allSettled(['learning.retrieve', 'calibration.report', 'self_model.get', 'learning.conflicts'].map(operation => execute({ file: binary, args: ['predict', 'operation', '--operation', operation, '--project-root', trusted.root_scope.root_path, '--continuity-id', trusted.continuity_id, '--json'] })));
            const project = (entry, mapper) => { try {
                return entry.status === 'fulfilled' ? mapper(entry.value) : { status: 'unavailable' };
            }
            catch {
                return { status: 'unavailable' };
            } };
            const epistemic = () => { const self = ancillary[2], conflict = ancillary[3]; if (self.status !== 'fulfilled' || conflict.status !== 'fulfilled' || self.value?.canonical !== true || conflict.value?.canonical !== true || self.value.status !== 'completed' || conflict.value.status !== 'completed' || !self.value.self_model || Array.isArray(self.value.self_model) || typeof self.value.self_model !== 'object' || !Array.isArray(conflict.value.conflicts) || conflict.value.conflicts.length > 1000)
                return { status: 'unavailable' }; return { status: 'connected', selfModelCount: Object.keys(self.value.self_model).length, conflictCount: conflict.value.conflicts.length, qualifier: 'Native self-model and learning-conflict coverage only; counts are not lessons, accuracy, or proof of improved behavior.' }; };
            return { installationId, origin: 'focusa-explicit-cli-read', records: clone(result.predictions), sequence: result.sequence, scopeVerified: true, scopeVerification: 'native-identity-and-explicit-cli-arguments', metacognition: epistemic(), learning: project(ancillary[0], projectNativeLearning), calibration: project(ancillary[1], projectNativeCalibration) };
        } };
}
