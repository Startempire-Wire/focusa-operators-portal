/** Generic read-only source entry point. No installation means no adapter or file reads. */
import { openSync, closeSync, fstatSync, readFileSync, readdirSync, realpathSync, lstatSync, constants } from 'node:fs';
import { resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { validateBusinessSourceBinding, resolveBoundSourcePath, disconnectedBusinessSources } from './business-source-bindings.mjs';
import { normalizeMail, normalizeArrivalState, normalizeTracker, normalizeRequests, REQUEST_MARKER } from './business-source-normalizers.mjs';
const missing = (id, message) => ({ id, state: 'unavailable', checkedAt: null, expiresAt: null, message });
function boundedFile(binding, path, max) {
    if (realpathSync(binding.root) !== binding.root || lstatSync(binding.root).isSymbolicLink())
        throw Error('source_root_changed');
    if (!realpathSync(path).startsWith(binding.root + sep))
        throw Error('source_root_mismatch');
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
        const stat = fstatSync(fd);
        if (!stat.isFile() || stat.size > max)
            throw Error('source_bound_exceeded');
        return JSON.parse(readFileSync(fd, 'utf8'));
    }
    finally {
        closeSync(fd);
    }
}
function requests(binding, path, now) {
    if (realpathSync(binding.root) !== binding.root || !realpathSync(path).startsWith(binding.root + sep) || lstatSync(path).isSymbolicLink())
        throw Error('source_root_mismatch');
    const db = new DatabaseSync(path, { readOnly: true });
    try {
        db.exec('PRAGMA busy_timeout=100');
        return normalizeRequests(db.prepare("SELECT t.id,t.request_id,t.conversation_id,t.input,t.status,t.created_at FROM turns t JOIN conversations c ON c.id=t.conversation_id WHERE c.owner=? AND COALESCE(t.office_context,c.office_context)='business' AND instr(t.input,?)>0 ORDER BY t.created_at DESC LIMIT 100").all(binding.requestActor, REQUEST_MARKER), now, binding).map(row => ({ ...row, assignedTo: binding.assistantName }));
    }
    finally {
        db.close();
    }
}
export function verifyBusinessSourceRoot(binding) {
    const scope = boundedFile(binding, resolve(binding.root, '.portal-business-source.json'), 4096);
    return scope && Object.keys(scope).sort().join(',') === 'account,installationId,requestActor,schema' && scope.schema === 1 && scope.installationId === binding.installationId && scope.account === binding.account && scope.requestActor === binding.requestActor;
}
export class PortableBusinessSources {
    constructor({ binding = null, now = Date.now, admitRoot = verifyBusinessSourceRoot, readJson = boundedFile, readRequests = requests, listFiles = readdirSync, readSheet = null } = {}) {
        this.binding = binding;
        this.now = now;
        this.admitRoot = admitRoot;
        this.readJson = readJson;
        this.readRequests = readRequests;
        this.listFiles = listFiles;
        this.readSheet = readSheet;
        this.read = this.read.bind(this);
        this.configured = this.binding === null ? null : validateBusinessSourceBinding(this.binding);
    }
    async read(actor) {
        if (!this.configured)
            return disconnectedBusinessSources();
        if (!this.configured.readActors.includes(actor))
            throw Object.assign(Error('These business records are not available for this account.'), { status: 403 });
        if (!this.configured.enabled.length)
            return disconnectedBusinessSources();
        try {
            if (this.admitRoot(this.configured) !== true)
                throw Error('source_root_scope_mismatch');
        }
        catch {
            return { ...disconnectedBusinessSources(), sources: [missing('business-connections', 'The saved source location does not match this office, or is not set up yet. No business records were read.')] };
        }
        const time = this.now(), items = [], sources = [];
        for (const adapter of this.configured.enabled) {
            try {
                if (adapter === 'mail') {
                    const dir = resolveBoundSourcePath(this.configured, 'mail');
                    if (this.listFiles === readdirSync && (realpathSync(this.configured.root) !== this.configured.root || !realpathSync(dir).startsWith(this.configured.root + sep) || lstatSync(dir).isSymbolicLink()))
                        throw Error('source_root_mismatch');
                    const names = this.listFiles(dir).filter(n => /^[A-Za-z0-9_-]+\.json$/.test(n));
                    if (names.length > 2000)
                        throw Error('source_count_exceeded');
                    let omitted = 0, foreign = 0, accepted = 0, latest = null;
                    for (const name of names) {
                        try {
                            const data = this.readJson(this.configured, resolve(dir, name), 300000);
                            if (data?.account !== this.configured.account) {
                                foreign++;
                                continue;
                            }
                            const item = normalizeMail(data, time, this.configured);
                            if (item) {
                                accepted++;
                                items.push(item);
                                if (!latest || item.observedAt > latest)
                                    latest = item.observedAt;
                            }
                        }
                        catch {
                            omitted++;
                        }
                    }
                    sources.push({ id: 'mail', state: foreign && !accepted ? 'unavailable' : omitted || foreign ? 'delayed' : 'recorded', checkedAt: latest, expiresAt: null, message: foreign ? 'Records for a different account were not used. Coverage is incomplete.' : omitted ? 'Some saved email checks could not be read. Original dates are retained.' : 'Saved email checks retain their original dates; current business results still need checking.' });
                }
                else if (adapter === 'arrivals') {
                    sources.push(normalizeArrivalState(this.readJson(this.configured, resolveBoundSourcePath(this.configured, 'arrivals'), 2000000), time, this.configured));
                }
                else if (adapter === 'requests') {
                    items.push(...this.readRequests(this.configured, resolveBoundSourcePath(this.configured, 'requests'), time));
                    sources.push({ id: 'requests', state: 'current', checkedAt: new Date(time).toISOString(), expiresAt: new Date(time + 60000).toISOString(), message: 'Saved requests are not proof of completed business work.' });
                }
                else if (adapter === 'trackers') {
                    if (typeof this.readSheet !== 'function') {
                        sources.push(missing('trackers', 'The approved tracker connection is not connected for this office yet.'));
                        continue;
                    }
                    for (const tracker of this.configured.trackers) {
                        const result = await this.readSheet({ installationId: this.configured.installationId, account: this.configured.account, spreadsheetId: tracker.id, range: 'Audit Log!A1:H400' });
                        if (result?.account !== this.configured.account || result?.spreadsheetId !== tracker.id || !Array.isArray(result.rows))
                            throw Error('tracker_response_scope_mismatch');
                        const rows = result.rows;
                        const at = new Date(time).toISOString();
                        items.push(...normalizeTracker(tracker.kind, rows, at, this.configured));
                        sources.push({ id: 'tracker-' + tracker.kind, state: 'current', checkedAt: at, expiresAt: new Date(time + 180000).toISOString(), message: 'Read from this office’s approved tracker; payment or service completion is not inferred.' });
                    }
                }
            }
            catch {
                sources.push(missing(adapter, 'This business connection could not be checked. No different account or source was tried.'));
            }
        }
        return { available: sources.some(s => s.state !== 'unavailable'), current: sources.length > 0 && sources.every(s => s.state === 'current'), items, sources, coverage: 'Only the explicitly configured sources for this office were read. Original dates and incomplete outcomes are preserved.' };
    }
}
export function createPortableBusinessSources({ binding = null, now = Date.now, admitRoot = verifyBusinessSourceRoot, readJson = boundedFile, readRequests = requests, listFiles = readdirSync, readSheet = null } = {}) {
    return new PortableBusinessSources(arguments[0]);
}
