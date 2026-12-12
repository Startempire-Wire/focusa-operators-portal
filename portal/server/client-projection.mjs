// Office consumer for the authorized client-platform projection.
// The caller never chooses client IDs: the allowlist lives in protected
// server configuration. Only the permitted display fields leave this module.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export const CONFIG_SCHEMA = 'portal.client-source-config.v1';
export const PROJECTION_SCHEMA = 'portal.client-projection.v1';
const MAX_IDS = 20, MAX_BYTES = 262144, PER_TIMEOUT_MS = 8000, DEFAULT_MAX_AGE_MS = 900000;
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const clean = (v, n) => typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, n) : '';
const iso = (v) => { const t = Date.parse(v ?? ''); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
const digest = (v) => createHash('sha256').update(String(v)).digest('hex').slice(0, 16);
// The staging schema records a basic profile only. Anything richer stays unknown.
const INTAKE = { complete: 'Client profile recorded', 'profile_complete': 'Client profile recorded', 'in_progress': 'Intake in progress', 'submitted': 'Intake submitted', 'needs_information': 'Intake needs information', 'abandoned': 'Intake abandoned', 'draft': 'Intake draft' };
export function unavailable(reason, message) {
    const text = {
        not_configured: 'Client and service records are not connected to this office yet. A protected source configuration and an authorized client allowlist are required.',
        invalid_configuration: 'The client source configuration is not valid, so no client records are shown. Other office records are unaffected.',
        source_unreachable: 'The client source could not be read now. The last permitted profile information is kept and clearly dated.',
        invalid_response: 'The client source returned an unexpected record, so nothing from it is shown.',
        forbidden: 'The client source refused this read. No client records are shown.',
    }[reason] ?? message;
    return { source: { id: 'client-service', label: 'Client and service records', state: 'unavailable', checkedAt: null, expiresAt: null, reason, message: text }, items: [], reason };
}
export function parseConfig(raw) {
    let d;
    try {
        d = JSON.parse(String(raw));
    }
    catch {
        return { error: 'invalid_configuration' };
    }
    if (d?.schema !== CONFIG_SCHEMA)
        return { error: 'invalid_configuration' };
    let url;
    try {
        url = new URL(String(d.baseUrl));
    }
    catch {
        return { error: 'invalid_configuration' };
    }
    // Loopback only. The office must not reach outside the cloud host for this source.
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.protocol !== 'http:' || url.username || url.password)
        return { error: 'invalid_configuration' };
    // Origin only: no extra path, query or fragment that could carry or redirect a credential.
    if (url.pathname !== '/' || url.search || url.hash)
        return { error: 'invalid_configuration' };
    const ids = d.allowedClientIds;
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_IDS || !ids.every(x => typeof x === 'string' && ID.test(x)))
        return { error: 'invalid_configuration' };
    const tokenFile = clean(d.tokenFile, 400);
    if (!tokenFile || tokenFile.length > 400)
        return { error: 'invalid_configuration' };
    const maxAge = Number.isFinite(d.maxAgeMs) && d.maxAgeMs >= 60000 && d.maxAgeMs <= 86400000 ? d.maxAgeMs : DEFAULT_MAX_AGE_MS;
    return { config: { baseUrl: url.toString().replace(/\/$/, ''), clientIds: [...new Set(ids)], tokenFile, maxAge, concurrency: Number.isFinite(d.concurrency) && d.concurrency > 0 && d.concurrency <= 4 ? d.concurrency : 2 } };
}
function project(projection, observedAt) {
    if (projection?.schema !== PROJECTION_SCHEMA || projection?.sourceQualification !== 'core_profile_only' || projection?.businessCompletion !== false)
        return { error: 'invalid_response' };
    const c = projection.client;
    if (!c || typeof c.id !== 'string' || !ID.test(c.id))
        return { error: 'invalid_response' };
    const name = [clean(c.preferred_name, 60), clean(c.legal_first_name, 60)].filter(Boolean).join(' ') || clean(c.legal_last_name, 60);
    if (!name)
        return { error: 'invalid_response' };
    const intake = INTAKE[clean(c.intake_status, 40)] ?? 'Client record state not recognized';
    const membership = clean(c.membership_state, 40);
    const updated = iso(c.updated_at);
    const suffix = updated ? ` · Profile dated ${updated.slice(0, 10)}` : '';
    return { row: {
            id: `client/${digest(c.id)}`, kind: 'client',
            business: 'Client records',
            title: name,
            summary: `${intake}${membership ? ` · Membership record: ${membership}` : ''}. This is a basic client profile only. The service or period, its next responsible person, deadlines and independent completion evidence are not covered by this source.`,
            status: c.intake_status === 'complete' || c.intake_status === 'profile_complete' ? 'needs_verification' : 'review_needed',
            recordedStatus: `${intake}${suffix}`.trim(),
            amount: '', due: '', dueAt: null, observedAt: updated ?? observedAt, checkedAt: observedAt,
            next: 'Confirm the service or period in the authorized client source before treating any work as a client case. Do not contact the client from this record.',
            href: null, recordHref: null, sourceKey: `office-check/client/${digest(c.id)}`, qualification: 'Basic profile only. Service and period progress are not covered by this source.',
        } };
}
async function bounded(url, init, { readFileSyncImpl = readFileSync, tokenFile, fetchImpl = fetch }) {
    let token;
    try {
        token = clean(readFileSyncImpl(tokenFile, 'utf8'), 1024);
    }
    catch {
        return { error: 'invalid_configuration' };
    }
    if (!token || token.length < 32)
        return { error: 'invalid_configuration' };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PER_TIMEOUT_MS);
    try {
        const response = await fetchImpl(url, { ...init, credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal, headers: { accept: 'application/json', authorization: 'Bearer ' + token } });
        if (response.status === 401 || response.status === 403)
            return { error: 'forbidden' };
        if (response.status === 404)
            return { error: 'not_found' };
        if (!response.ok)
            return { error: 'source_unreachable' };
        const text = await response.text();
        if (text.length > MAX_BYTES)
            return { error: 'invalid_response' };
        let d;
        try {
            d = JSON.parse(text);
        }
        catch {
            return { error: 'invalid_response' };
        }
        return { data: d };
    }
    catch {
        return { error: 'source_unreachable' };
    }
    finally {
        clearTimeout(timer);
    }
}
export async function readClientService({ config, now = new Date().toISOString(), fetchImpl = fetch, readFileSyncImpl = readFileSync } = {}) {
    if (!config)
        return unavailable('not_configured');
    const observedAt = now;
    const results = [];
    const queue = [...config.clientIds];
    const workers = Array.from({ length: Math.min(config.concurrency, queue.length) }, async () => {
        while (queue.length) {
            const id = queue.shift();
            const outcome = await bounded(`${config.baseUrl}/api/portal/client/${encodeURIComponent(id)}`, {}, ({ tokenFile: config.tokenFile, fetchImpl, readFileSyncImpl }));
            if (outcome.error)
                results.push({ id, error: outcome.error });
            else {
                if (outcome.data?.client?.id !== id) {
                    results.push({ id, error: 'invalid_response' });
                    continue;
                }
                const p = project(outcome.data, observedAt);
                if (p.error)
                    results.push({ id, error: p.error });
                else
                    results.push({ id, row: p.row });
            }
        }
    });
    await Promise.all(workers);
    if (results.some(r => r.error === 'forbidden' || r.error === 'invalid_configuration'))
        return unavailable(results.find(r => r.error === 'forbidden') ? 'forbidden' : 'invalid_configuration');
    const items = results.filter(r => r.row).map(r => r.row);
    const failures = results.filter(r => !r.row);
    if (!items.length)
        return unavailable(failures.some(f => f.error === 'invalid_response') ? 'invalid_response' : 'source_unreachable');
    const state = failures.length ? 'delayed' : 'current';
    return { items, reason: failures.length ? 'partial_failure' : null, source: {
            id: 'client-service', label: 'Client and service records', state, checkedAt: observedAt,
            expiresAt: new Date(Date.parse(observedAt) + config.maxAge).toISOString(),
            message: failures.length
                ? `${items.length} client profile(s) were read; ${failures.length} could not be read now. These are basic profiles only, not client cases, and no service or period progress is claimed.`
                : `${items.length} client profile(s) were read from the authorized client source. These are basic profiles only, not client cases. The service or period, next responsible person and completion evidence still need the client source.`,
        } };
}
export class ClientProjectionReader {
    constructor({ loadConfig, now = Date.now, fetchImpl = fetch, readFileSyncImpl = readFileSync, refreshMs = 120000 } = {}) {
        this.loadConfig = loadConfig;
        this.now = now;
        this.fetchImpl = fetchImpl;
        this.readFileSyncImpl = readFileSyncImpl;
        this.refreshMs = refreshMs;
        this.load = this.load.bind(this);
        this.start = this.start.bind(this);
        this.read = this.read.bind(this);
        this.generation=0;this.snapshot = unavailable('not_configured');
        this.pending = null;
        this.next = 0;
        this.lastConfig = null;
        this.configError = null;
        this.settled = () => this.pending ?? Promise.resolve();
    }
    load() {
        let raw = null;
        try {
            raw = this.loadConfig?.();
        }
        catch {
            raw = null;
        }
        if (raw == null) {
            this.configError = 'not_configured';
            return null;
        }
        const parsed = parseConfig(raw);
        if (parsed.error) {
            this.configError = parsed.error;
            return null;
        }
        this.configError = null;
        return parsed.config;
    }
    start(config) {
        if(this.pending||this.now()<this.next)return;this.next=this.now()+this.refreshMs;
        const generation=this.generation;
        const operation=(async()=>{try{const result=await readClientService({config,now:new Date(this.now()).toISOString(),fetchImpl:this.fetchImpl,readFileSyncImpl:this.readFileSyncImpl});if(generation===this.generation)this.snapshot=result;}catch{if(generation===this.generation)this.snapshot={items:this.snapshot.items,source:{...this.snapshot.source,state:this.snapshot.source.state==='current'?'stale':this.snapshot.source.state}};}finally{if(this.pending===operation)this.pending=null;}})();
        this.pending=operation;
    }
    read() {
        const config = this.load();
        if (!config){if(this.lastConfig!==null){this.generation++;this.lastConfig=null;this.snapshot=unavailable(this.configError??'not_configured');this.next=0;}return { items: [], source: unavailable(this.configError ?? 'not_configured').source };}
        if (!this.lastConfig || JSON.stringify(this.lastConfig) !== JSON.stringify(config)) {
            this.lastConfig = config;this.generation++;this.next=0;
            this.snapshot = unavailable('not_configured');
        }
        this.start(config);
        const age = Date.parse(this.snapshot.source.checkedAt ?? '');
        const expired = Number.isFinite(age) && this.now() - age > config.maxAge;
        const source = this.snapshot.source.state === 'unavailable' ? this.snapshot.source : expired ? { ...this.snapshot.source, state: 'stale', message: this.snapshot.source.message + ' This view has not been rechecked within its allowed window.' } : this.snapshot.source;
        return { items: this.snapshot.items, source };
    }
    get refreshing() { return !!this.pending; }
}
// Synchronous, cached view for the office feed. A slow or failed read never
// blocks other records, and the previous permitted profiles stay dated.
export function createClientProjectionReader({ loadConfig, now = Date.now, fetchImpl = fetch, readFileSyncImpl = readFileSync, refreshMs = 120000 } = {}) {
    return new ClientProjectionReader(arguments[0]);
}
