import { createHash } from 'node:crypto';
import { calendarEventValid, calendarTimeZone, calendarHref, calendarProviderValid, assertCalendarSnapshot } from '../shared/portal-calendar.mjs';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+:]{1,120}$/.test(v);
const clean = (v, max) => typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, max) : '';
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const iso = n => new Date(n).toISOString();
function localParts(at, timeZone) { return Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(at).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)])); }
function midnight(year, month, day, timeZone) { const target = Date.UTC(year, month - 1, day); let n = target; for (let i = 0; i < 3; i++) {
    const p = localParts(n, timeZone);
    n += target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
} return n; }
export function calendarWindow(now, timeZone, days) { const p = localParts(now, timeZone), end = new Date(Date.UTC(p.year, p.month - 1, p.day + days)); return { windowStart: iso(midnight(p.year, p.month, p.day, timeZone)), windowEnd: iso(midnight(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate(), timeZone)) }; }
export function normalizeCalendarEvents(rows, { approvedLinkOrigins = [], maxEvents = 100 } = {}) {
    if (!Array.isArray(rows) || rows.length > 1000)
        throw Error('Invalid calendar response');
    const events = [], seen = new Set();
    let omitted = false;
    for (const r of rows) {
        if (r?.status === 'cancelled' || r?.attendees?.some(a => a?.self === true && a.responseStatus === 'declined'))
            continue;
        if (!r || !['confirmed', 'tentative'].includes(r.status)) {
            omitted = true;
            continue;
        }
        const allDay = typeof r?.start?.date === 'string', start = allDay ? r.start.date : r?.start?.dateTime, end = allDay ? r?.end?.date : r?.end?.dateTime;
        let href = calendarHref(r.htmlLink);
        if (href && !approvedLinkOrigins.includes(new URL(href).origin))
            href = null;
        const event = { id: typeof r?.id === 'string' ? r.id : '', title: clean(r?.summary, 300) || 'Calendar event', start, end, allDay, startTimeZone: calendarTimeZone(r?.start?.timeZone) ? r.start.timeZone : null, endTimeZone: calendarTimeZone(r?.end?.timeZone) ? r.end.timeZone : null, status: r?.status === 'tentative' ? 'tentative' : 'confirmed', href, ...clean(r?.location, 500) && !/(?:https?:\/\/|www\.|\b[^\s@]+@[^\s@]+\.[^\s@]+|(?:token|secret|password|credential|signature)=)/i.test(r.location) ? { location: clean(r.location, 500) } : {} };
        if (!calendarEventValid(event)) {
            omitted = true;
            continue;
        }
        if (seen.has(event.id))
            continue;
        seen.add(event.id);
        events.push(event);
    }
    events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
    return { events: events.slice(0, maxEvents), hasMore: omitted || events.length > maxEvents };
}
export class PortalCalendarReader {
 #state={};
    constructor({ installationId, sourceId, actors, readSource = null, timeZone, provider = null, approvedLinkOrigins = [], windowDays = 30, maxEvents = 100, ttlMs = 60000, timeoutMs = 20000, retryMs = 60000, load = () => null, persist = () => { }, now = Date.now } = {}) {
        this.installationId = installationId;
        this.sourceId = sourceId;
        this.actors = Object.freeze([...actors]);
        this.readSource = readSource;
        this.timeZone = timeZone;
        this.provider = provider;
        this.approvedLinkOrigins = Object.freeze([...approvedLinkOrigins]);
        this.windowDays = windowDays;
        this.maxEvents = maxEvents;
        this.ttlMs = ttlMs;
        this.timeoutMs = timeoutMs;
        this.retryMs = retryMs;
        this.load = load;
        this.persist = persist;
        this.now = now;
        this.view = this.view.bind(this);
        this.refresh = this.refresh.bind(this);
        this.read = this.read.bind(this);
        this.revisionKey = this.revisionKey.bind(this);
        if (!calendarProviderValid(this.provider) || !token(this.installationId) || !token(this.sourceId) || !Array.isArray(this.actors) || !this.actors.length || this.actors.some(a => !token(a)) || !calendarTimeZone(this.timeZone) || this.readSource !== null && typeof this.readSource !== 'function' || !Number.isInteger(this.windowDays) || this.windowDays < 1 || this.windowDays > 90 || !Number.isInteger(this.maxEvents) || this.maxEvents < 1 || this.maxEvents > 100 || this.ttlMs < 1000 || this.retryMs < 1000 || this.timeoutMs < 1 || this.approvedLinkOrigins.some(o => { try {
            const u = new URL(o);
            return u.origin !== o || u.protocol !== 'https:';
        }
        catch {
            return true;
        } }))
            throw Error('Explicit calendar source and actor bindings required');
        this.trustedProvider = this.provider === null ? null : Object.freeze({ ...this.provider });
        this.#state.allowed = new Set(this.actors);
        this.binding = hash({ installationId: this.installationId, sourceId: this.sourceId, timeZone: this.timeZone, windowDays: this.windowDays, maxEvents: this.maxEvents, approvedLinkOrigins: this.approvedLinkOrigins });
        this.coverage = 'Selected connected calendar only, within the displayed date window. Other calendars and commitments are not included; an entry is not proof of attendance or completed business work.';
        this.#state.cached = null;
        this.#state.pending = null;
        this.#state.nextAttempt = 0;
        this.#state.failed = false;
        try {
            const s = this.load();
            if (s?.binding === this.binding && s?.failure === true && Number.isFinite(Date.parse(s.retryAt)) && Date.parse(s.retryAt) > this.now()) {
                this.#state.failed = true;
                this.#state.nextAttempt = Date.parse(s.retryAt);
            }
            if (s?.binding === this.binding && s?.snapshot?.schema === 'portal-calendar-cache.v1' && s.snapshot.installationId === this.installationId && s.snapshot.sourceId === this.sourceId) {
                const v = s.snapshot;
                if (Array.isArray(v.events) && v.events.length <= this.maxEvents && v.events.every(e => calendarEventValid(e) && (e.href === null || this.approvedLinkOrigins.includes(new URL(e.href).origin))) && typeof v.hasMore === 'boolean' && Number.isFinite(Date.parse(v.windowStart)) && Number.isFinite(Date.parse(v.windowEnd)) && Date.parse(v.windowEnd) > Date.parse(v.windowStart) && Number.isFinite(Date.parse(v.checkedAt)) && Date.parse(v.checkedAt) <= this.now() + 60000 && v.timeZone === this.timeZone) {
                    this.#state.cached = v;
                }
            }
        }
        catch { }
        this.canRead = actor => token(actor) && this.#state.allowed.has(actor);
        this.cacheBinding = this.binding;
 Object.freeze(this);
    }
    view(actor) {
        const window = this.#state.cached ?? { ...calendarWindow(this.now(), this.timeZone, this.windowDays), timeZone: this.timeZone }, fresh = this.#state.cached && this.now() - Date.parse(this.#state.cached.checkedAt) < this.ttlMs && !this.#state.failed;
        return assertCalendarSnapshot({ schema: 'portal-calendar.v1', installationId: this.installationId, saveScope: hash({ actor, installationId: this.installationId }), source: { provider: this.trustedProvider, state: !this.#state.cached ? 'unavailable' : fresh ? (this.#state.cached.hasMore ? 'partial' : 'current') : 'stale', checkedAt: this.#state.cached?.checkedAt ?? null, windowStart: window.windowStart, windowEnd: window.windowEnd, timeZone: this.timeZone, coverage: this.coverage, hasMore: this.#state.cached?.hasMore ?? false, retryAt: this.#state.failed && this.#state.nextAttempt > this.now() ? iso(this.#state.nextAttempt) : null }, events: this.#state.cached?.events ?? [] }, this.installationId);
    }
    async refresh() {
        const window = calendarWindow(this.now(), this.timeZone, this.windowDays), controller = new AbortController();
        let timer;
        try {
            const result = await Promise.race([this.readSource({ installationId: this.installationId, sourceId: this.sourceId, ...window, timeZone: this.timeZone, maxEvents: this.maxEvents, signal: controller.signal }), new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('Calendar read timed out')); }, this.timeoutMs); })]);
            if (result?.installationId !== this.installationId || result.sourceId !== this.sourceId || result.windowStart !== window.windowStart || result.windowEnd !== window.windowEnd || result.timeZone !== this.timeZone || !Number.isFinite(Date.parse(result.checkedAt)) || Date.parse(result.checkedAt) > this.now() + 60000 || this.now() - Date.parse(result.checkedAt) > this.ttlMs || typeof result.hasMore !== 'boolean')
                throw Error('Calendar source scope mismatch');
            const normalized = normalizeCalendarEvents(result.events, { approvedLinkOrigins: this.approvedLinkOrigins, maxEvents: this.maxEvents });
            const value = { schema: 'portal-calendar-cache.v1', installationId: this.installationId, sourceId: this.sourceId, ...window, timeZone: this.timeZone, checkedAt: result.checkedAt, events: normalized.events, hasMore: result.hasMore || normalized.hasMore };
            await this.persist({ binding: this.binding, snapshot: value });
            this.#state.cached = value;
            this.#state.failed = false;
            this.#state.nextAttempt = this.now() + this.ttlMs;
        }
        catch (error) {
            this.#state.failed = true;
            const wait = Number.isFinite(error?.retryAfterMs) && error.retryAfterMs > 0 ? error.retryAfterMs : this.retryMs;
            this.#state.nextAttempt = this.now() + Math.max(this.retryMs, wait);
            try {
                await this.persist({ binding: this.binding, snapshot: this.#state.cached, failure: true, retryAt: iso(this.#state.nextAttempt) });
            }
            catch { }
        }
        finally {
            clearTimeout(timer);
        }
    }
    async read(actor) { if (!this.canRead(actor))
        throw Object.assign(Error('Calendar entries are not available for this account.'), { status: 403 }); if (this.readSource && (!this.#state.cached || this.now() - Date.parse(this.#state.cached.checkedAt) >= this.ttlMs) && this.now() >= this.#state.nextAttempt) {
        if (!this.#state.pending)
            this.#state.pending = this.refresh().finally(() => { this.#state.pending = null; });
        await this.#state.pending;
    }
    else if (this.#state.pending)
        await this.#state.pending; return this.view(actor); }
    revisionKey(actor) { if (!this.canRead(actor))
        return null; return hash({ checkedAt: this.#state.cached?.checkedAt ?? null, failed: this.#state.failed, nextAttempt: this.#state.nextAttempt, events: this.#state.cached?.events ?? [] }); }
}
/** One explicitly bound source. Callers cannot select a provider/account/window. */
export function createPortalCalendarReader({ installationId, sourceId, actors, readSource = null, timeZone, provider = null, approvedLinkOrigins = [], windowDays = 30, maxEvents = 100, ttlMs = 60000, timeoutMs = 20000, retryMs = 60000, load = () => null, persist = () => { }, now = Date.now } = {}) {
    return new PortalCalendarReader(arguments[0]);
}
