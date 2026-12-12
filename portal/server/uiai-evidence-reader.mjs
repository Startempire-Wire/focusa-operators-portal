/** Permission-checked projection of the native UIAI registry. No evidence storage or rebinding. */
import { createHash } from 'node:crypto';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(v);
const ref = v => typeof v === 'string' && v.length > 0 && v.length <= 500 && !/[\x00-\x1f]/.test(v);
const hash = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const stamp = v => typeof v === 'string' && Number.isFinite(Date.parse(v));
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const same = (row, b) => row?.project_ref === b.projectRef && row?.workstream_ref === b.workstreamRef;
const revision = v => Number.isSafeInteger(v) && v > 0;
const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
export class UiAiEvidenceReader {
    constructor({ installationId, bindings, transport, now = Date.now } = {}) {
        this.installationId = installationId;
        this.bindings = bindings;
        this.transport = transport;
        this.now = now;
        this.validateRow = this.validateRow.bind(this);
        this.project = this.project.bind(this);
        this.resolve = this.resolve.bind(this);
        this.manifest = this.manifest.bind(this);
        this.scopes = this.scopes.bind(this);
        this.list = this.list.bind(this);
        this.read = this.read.bind(this);
        this.asset = this.asset.bind(this);
        if (!token(this.installationId) || !Array.isArray(this.bindings) || this.bindings.length > 100 || typeof this.transport !== 'function' || typeof this.now !== 'function')
            throw Error('Explicit evidence installation, bindings and native transport required');
        this.scopesInternal = new Map();
        for (const b of this.bindings) {
            if (!b || !token(b.id) || !ref(b.projectRef) || !ref(b.workstreamRef) || !ref(b.label) || !Array.isArray(b.readActors) || !b.readActors.length || b.readActors.some(a => !token(a)) || this.scopesInternal.has(b.id) || b.recordId !== undefined && !ref(b.recordId))
                throw Error('Explicit evidence stream bindings required');
            this.scopesInternal.set(b.id, Object.freeze({ ...b, readActors: [...b.readActors] }));
        }
        this.allowed = (actor, id) => { const b = this.scopesInternal.get(id); if (!token(actor) || !b || !b.readActors.includes(actor))
            fail(403, 'This workstream’s evidence is not available for this account.'); return b; };
        this.identity = actor => ({ schema: 'portal-evidence.v1', installationId: this.installationId, saveScope: createHash('sha256').update(JSON.stringify({ actor, installationId: this.installationId })).digest('hex'), checkedAt: new Date(this.now()).toISOString() });
        this.query = (path, values) => path + '?' + new URLSearchParams(values);
        this.native = async (path, options = {}) => { try {
            return await this.transport({ method: 'GET', path, ...options });
        }
        catch (error) {
            fail([401, 403, 404, 429].includes(error?.status) ? error.status : 503, 'The native evidence source could not be checked. No different source was tried.');
        } };
    }
    validateRow(row, b) { if (!same(row, b) || !ref(row.artifact_ref) || !revision(row.revision) || !hash(row.manifest_sha256) || !ref(row.title) || !stamp(row.captured_at) || !stamp(row.freshness_observed_at) || !['pending', 'passed', 'failed', 'blocked', 'indeterminate', 'disputed'].includes(row.verification) || !['local', 'lan', 'tailnet', 'private_team', 'unlisted', 'public_safe'].includes(row.access) || !['none', 'redacted', 'blocked', 'public_safe'].includes(row.redaction) || !['ineligible', 'blocked', 'stale', 'eligible_for_closure', 'completed', 'reopened'].includes(row.closure))
        fail(502, 'The native evidence relation could not be verified.'); return row; }
    project(row) { return { artifactRef: row.artifact_ref, revision: row.revision, title: text(row.title, 500), summary: text(row.summary, 2000), manifestSha256: row.manifest_sha256, capturedAt: row.captured_at, observedAt: row.freshness_observed_at, verification: row.verification, access: row.access, redaction: row.redaction, closure: row.closure, delivery: 'not-checked', truthNotice: 'Evidence capture, integrity, review and completed business work are separate states.' }; }
    async resolve(actor, input) { const b = this.allowed(actor, input.streamId); if (!ref(input.artifactRef) || !revision(input.revision))
        fail(400, 'Use the original evidence reference and revision.'); const row = this.validateRow(await this.native(this.query('/api/evidence/registry/resolve', { project_ref: b.projectRef, artifact_ref: input.artifactRef, revision: String(input.revision) })), b); if (row.artifact_ref !== input.artifactRef || row.revision !== input.revision)
        fail(502, 'The evidence revision does not match the requested record.'); return { b, row }; }
    async manifest(actor, input) { const { b, row } = await this.resolve(actor, input); const result = await this.native(this.query('/api/evidence/artifacts/manifest', { artifact_id: row.artifact_ref, revision: String(row.revision) })); const m = result?.manifest, e = result?.entry; if (result?.schema !== 'uiai.evidence_artifact_manifest_read.v1' || m?.artifact_id !== row.artifact_ref || m?.revision !== row.revision || m?.scope?.project?.project_ref !== b.projectRef || m?.scope?.workstream?.workstream_ref !== b.workstreamRef || e?.artifact_id !== row.artifact_ref || e?.revision !== row.revision || e?.manifest_sha256 !== row.manifest_sha256 || m?.policy?.access_class !== row.access || m?.policy?.redaction_state !== row.redaction || !Array.isArray(m.assets) || m.assets.length > 200)
        fail(502, 'The evidence manifest does not confirm this workstream and revision.'); return { b, row, m }; }
    scopes(actor) { if (!token(actor))
        fail(403, 'Evidence is private.'); return { ...this.identity(actor), operation: 'scopes', streams: [...this.scopesInternal.values()].filter(b => b.readActors.includes(actor)).map(b => ({ id: b.id, label: b.label, ...b.recordId ? { recordId: b.recordId } : {} })) }; }
    async list(actor, { streamId, cursor = null } = {}) { const b = this.allowed(actor, streamId); if (cursor !== null && (typeof cursor !== 'string' || cursor.length < 1 || cursor.length > 2000 || /[\x00-\x1f]/.test(cursor)))
        fail(400, 'The evidence page reference is invalid.'); const value = await this.native(this.query('/api/evidence/registry/', { project_ref: b.projectRef, workstream_ref: b.workstreamRef, page_size: '25', resource_profile: 'lowmem', ...cursor ? { cursor } : {} })); if (value?.schema !== 'uiai.evidence_registry_page.v1' || value.project_ref !== b.projectRef || !Array.isArray(value.rows) || value.rows.length > 25 || !Number.isSafeInteger(value.index_revision) || !['ready', 'stale_index', 'corrupt_index', 'rebuilding', 'degraded'].includes(value.index_state) || !stamp(value.observed_at) || value.next_cursor !== undefined && typeof value.next_cursor !== 'string')
        fail(502, 'The evidence registry page could not be verified.'); return { ...this.identity(actor), operation: 'list', streamId, sourceObservedAt: value.observed_at, indexState: value.index_state, indexRevision: value.index_revision, nextCursor: value.next_cursor || null, rows: value.rows.map(r => this.project(this.validateRow(r, b))), coverage: { complete: false, message: 'One bounded native registry page for this assigned project/workstream. An empty page is not proof that no other evidence exists.' } }; }
    async read(actor, input) { const { row, m } = await this.manifest(actor, input); const assets = m.assets.filter(a => ['image/png', 'image/jpeg', 'image/webp'].includes(a.media_type) && ['none', 'redacted', 'public_safe'].includes(a.redaction_state) && hash(a.sha256) && Number.isSafeInteger(a.byte_size) && a.byte_size > 0 && a.byte_size <= 16777216).map(a => ({ sha256: a.sha256, mediaType: a.media_type, bytes: a.byte_size, altText: text(a.alt_text, 500), verificationClass: text(a.verification_class, 100) })); return { ...this.identity(actor), operation: 'read', streamId: input.streamId, evidence: this.project(row), assets: row.redaction === 'blocked' ? [] : assets, packageState: 'not-checked', packageMessage: 'Native EPWA delivery and portable-package availability have not been confirmed by this registry read. This preview does not certify delivery or completion.' }; }
    async asset(actor, input) { const { row, m } = await this.manifest(actor, input); if (row.redaction === 'blocked' || !hash(input.sha256))
        fail(403, 'This evidence image cannot be shown.'); const a = m.assets.find(a => a.sha256 === input.sha256 && ['none', 'redacted', 'public_safe'].includes(a.redaction_state) && ['image/png', 'image/jpeg', 'image/webp'].includes(a.media_type) && Number.isSafeInteger(a.byte_size) && a.byte_size > 0 && a.byte_size <= 16777216); if (!a)
        fail(404, 'That image is not declared by this evidence revision.'); const result = await this.native('/api/evidence/artifacts/assets/' + a.sha256, { binary: true, maxBytes: 16777216 }); const bytes = result?.bytes; if (!Buffer.isBuffer(bytes) || bytes.length !== a.byte_size || createHash('sha256').update(bytes).digest('hex') !== a.sha256)
        fail(502, 'The native evidence image did not match its declared fingerprint.'); return { bytes, mediaType: a.media_type }; }
}
export function createUiAiEvidenceReader({ installationId, bindings, transport, now = Date.now } = {}) {
    return new UiAiEvidenceReader(arguments[0]);
}
/** Optional native HTTP transport. The credential provider is server-owned, never returned. */
export function createUiAiEvidenceTransport({ origin, headers, fetchImpl = globalThis.fetch, timeoutMs = 6000 } = {}) {
    const base = new URL(origin);
    if (base.origin !== origin || base.username || base.password || !['https:', 'http:'].includes(base.protocol) || base.protocol === 'http:' && !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname) || typeof headers !== 'function' || typeof fetchImpl !== 'function' || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 15000)
        throw Error('Explicit protected native evidence transport required');
    return async ({ method, path, binary = false, maxBytes = 1048576 }) => { if (method !== 'GET' || typeof path !== 'string' || !/^\/api\/evidence\/(registry\/(?:\?|resolve\?)|artifacts\/(?:manifest\?|assets\/[a-f0-9]{64}$))/.test(path) || !Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 16777216)
        throw Error('Bounded native evidence read required'); const response = await fetchImpl(origin + path, { method: 'GET', headers: await headers(), redirect: 'error', signal: AbortSignal.timeout(timeoutMs) }); if (!response.ok)
        throw Object.assign(Error('Native evidence read failed'), { status: response.status }); const parts = []; let size = 0; for await (const part of response.body) {
        size += part.byteLength;
        if (size > maxBytes)
            throw Error('Native evidence response exceeded bound');
        parts.push(Buffer.from(part));
    } const bytes = Buffer.concat(parts); return binary ? { bytes } : JSON.parse(bytes.toString('utf8')); };
}
