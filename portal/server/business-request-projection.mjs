/** Per-authenticated-actor projection over the existing portal request store.
 * Shared account sources remain unchanged. No new conversations, replay, writes,
 * role grants, guessed actor aliases or arbitrary database paths are accepted.
 */
import { createHash } from 'node:crypto';
import { normalizeRequestRows, REQUEST_MARKER } from './business-source-normalizers.mjs';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(v);
export class BusinessRequestProjection {
    constructor({ db, canRead, read, assistantName, now = Date.now } = {}) {
        this.db = db;
        this.canRead = canRead;
        this.readSource = read;
        this.assistantName = assistantName;
        this.now = now;
        this.revision = this.revision.bind(this);
        this.read = this.read.bind(this);
        if (!this.db || typeof this.db.prepare !== 'function' || typeof this.canRead !== 'function' || typeof this.readSource !== 'function' || typeof this.assistantName !== 'string' || !this.assistantName.trim() || this.assistantName.length > 100 || typeof this.now !== 'function')
            throw Error('Explicit trusted business request projection required');
        this.allowed = actor => token(actor) && this.canRead(actor) === true;
        this.selected = this.db.prepare("SELECT t.id,t.request_id,t.conversation_id,t.input,t.status,t.created_at FROM turns t JOIN conversations c ON c.id=t.conversation_id WHERE c.owner=? AND COALESCE(t.office_context,c.office_context)='business' AND instr(t.input,?)>0 ORDER BY t.created_at DESC,t.id DESC LIMIT 100");
        this.states = this.db.prepare("SELECT t.id,t.request_id,t.status FROM turns t JOIN conversations c ON c.id=t.conversation_id WHERE c.owner=? AND COALESCE(t.office_context,c.office_context)='business' AND instr(t.input,?)>0 ORDER BY t.created_at DESC,t.id DESC LIMIT 100");
    }
    revision(actor) { if (!this.allowed(actor))
        return null; try {
        return createHash('sha256').update(JSON.stringify(this.states.all(actor, REQUEST_MARKER))).digest('hex');
    }
    catch {
        return null;
    } }
    async read(actor) {
        if (!this.allowed(actor))
            throw Object.assign(Error('These business requests are not available for this account.'), { status: 403 });
        const view = await this.readSource(actor);
        if (!view?.office || !Array.isArray(view.office.items) || !Array.isArray(view.office.sources))
            return view;
        const at = this.now();
        let own = [], available = true;
        try {
            own = normalizeRequestRows(this.selected.all(actor, REQUEST_MARKER), at, { assistantName: this.assistantName }).map(row => ({ ...row, summary: 'A request saved in your authenticated business conversation. A response is not proof of completed business work.', audienceReview: { state: 'own-request', basis: 'same-authenticated-actor-business-conversation', purposeVerified: false }, requestReadability: { canRead: true, basis: 'same-authenticated-actor-business-conversation' } }));
        }
        catch {
            available = false;
        }
        const ownIds = new Set(own.map(row => row.id));
        const inherited = view.office.items.filter(row => !ownIds.has(row.id)).map(row => row?.kind === 'request' && row.requestReference ? { ...row, responsibility: { role: 'operator', basis: 'server-bound-assistant-request', label: this.assistantName }, audienceReview: { state: 'unclassified', basis: 'request-purpose-not-established' }, requestReadability: { canRead: false, basis: 'original-owner-not-verified-for-this-actor' }, summary: 'Earlier saved reference; its audience and business purpose are not established for this signed-in account.' } : row);
        const items = [...own, ...inherited];
        const checkedAt = new Date(at).toISOString(), source = { id: 'requests', label: 'Your saved business requests', state: available ? 'current' : 'unavailable', checkedAt: available ? checkedAt : null, expiresAt: available ? new Date(at + 60000).toISOString() : null, message: available ? 'Read up to 100 saved requests from this signed-in account’s own business conversations. Earlier operator references retain their separate audience-review state. A reply is not a completed business outcome.' : 'Your saved business requests could not be checked. Earlier references are not assumed to be your current work.' };
        return { ...view, available: view.available === true || own.length > 0, current: view.current === true && available, revision: createHash('sha256').update(JSON.stringify([view.revision, actor, this.revision(actor), available])).digest('hex'), office: { ...view.office, items, sources: [...view.office.sources.filter(s => s.id !== 'requests'), source] }, requestCoverage: { complete: false, scope: 'own-business-conversations', limit: 100, returned: own.length, available, message: 'Only this authenticated actor’s saved business requests are actionable here. Earlier unreviewed operator references are retained as qualified history, not business commitments.' } };
    }
}
export function createBusinessRequestProjection({ db, canRead, read, assistantName, now = Date.now } = {}) {
    return new BusinessRequestProjection(arguments[0]);
}
