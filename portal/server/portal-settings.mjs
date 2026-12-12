import { validatePortfolio } from '../shared/portal-portfolio.mjs';
import { createHash } from 'node:crypto';
import { validatePortalGuide } from '../shared/portal-guide.mjs';
import { validateUpdates } from '../shared/portal-updates.mjs';
import { validateAppearance } from '../shared/portal-appearance.mjs';
import { validateMenu, validateContent } from '../shared/portal-presentation.mjs';
/** Presentation only. Installation and actor membership are trusted server inputs. */
const fields = ['businessName', 'assistantName', 'tagline', 'logo', 'locale', 'timeZone', 'accentColor', 'links'];
const invalid = message => { throw Object.assign(Error(message), { status: 400 }); };
function plain(value, max = 100) { return typeof value === 'string' && value.trim() && value.length <= max && !/[\u0000-\u001f<>]/.test(value); }
export function validatePortalSettings(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !fields.includes(k) && !['menu', 'content', 'appearance', 'updates', 'portalName', 'guide', 'portfolio'].includes(k)) || fields.some(k => !Object.hasOwn(value, k)))
        invalid('Some business settings could not be read.');
    for (const key of ['businessName', 'assistantName', 'tagline', 'locale', 'timeZone'])
        if (!plain(value[key]))
            invalid('Check the business name, introduction and office time.');
    if (Object.hasOwn(value, 'portalName') && !plain(value.portalName))
        invalid('Use a clear portal name. The assistant name is separate.');
    try {
        new Intl.DateTimeFormat(value.locale, { timeZone: value.timeZone });
    }
    catch {
        invalid('Choose a valid language and office timezone.');
    }
    if (!/^#[a-fA-F0-9]{6}$/.test(value.accentColor))
        invalid('Choose a valid brand color.');
    if (typeof value.logo !== 'string')
        invalid('Choose a PNG logo.');
    if (!/^\/icons\/[a-zA-Z0-9._-]+\.(svg|png)$/.test(value.logo)) {
        if (!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.logo))
            invalid('Upload a PNG logo, not a web address or SVG.');
        const raw = Buffer.from(value.logo.slice(22), 'base64');
        if (raw.length > 262144 || raw.length < 45 || raw.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || raw.toString('ascii', 12, 16) !== 'IHDR' || raw.readUInt32BE(16) < 1 || raw.readUInt32BE(16) > 1024 || raw.readUInt32BE(20) < 1 || raw.readUInt32BE(20) > 1024 || !raw.subarray(-12).equals(Buffer.from('0000000049454e44ae426082', 'hex')))
            invalid('Use a PNG logo under 256 KB and no larger than 1024 by 1024 pixels.');
    }
    if (!Array.isArray(value.links) || value.links.length > 8)
        invalid('Use no more than eight service links.');
    for (const link of value.links) {
        if (!link || typeof link !== 'object' || Object.keys(link).sort().join(',') !== 'description,href,icon,label' || !plain(link.label) || !plain(link.description) || !['work', 'knowledge', 'today', 'briefings'].includes(link.icon))
            invalid('Check each service name and description.');
        let u;
        try {
            u = new URL(link.href);
        }
        catch {
            invalid('Each service needs a full secure web address.');
        }
        if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.href.length > 500)
            invalid('Use secure web addresses without passwords, codes or extra parameters.');
    }
    try {
        if (Object.hasOwn(value, 'portfolio'))
            validatePortfolio(value.portfolio);
        if (Object.hasOwn(value, 'guide'))
            validatePortalGuide(value.guide);
        if (Object.hasOwn(value, 'updates'))
            validateUpdates(value.updates);
        if (Object.hasOwn(value, 'appearance'))
            validateAppearance(value.appearance);
        if (Object.hasOwn(value, 'menu'))
            validateMenu(value.menu);
        if (Object.hasOwn(value, 'content'))
            validateContent(value.content);
    }
    catch (e) {
        invalid(e.message);
    }
    return JSON.parse(JSON.stringify(value));
}
export function brandTextColor(hex) {
    const rgb = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
    return (luminance + .05) / .05 >= 1.05 / (luminance + .05) ? '#000000' : '#ffffff';
}
const canonical = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const digest = value => createHash('sha256').update(canonical(value)).digest('hex');
const requestToken = value => typeof value === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(value);
/** Opaque continuity identity only; callers must authorize actor separately. */
export function portalActorScope({ installationId, actor }) { if (typeof installationId !== 'string' || !installationId || typeof actor !== 'string' || !actor)
    throw Error('Explicit admitted actor identity required'); return digest({ installationId, actor }); }
export class PortalSettingsStore {
    constructor({ db, installationId, owners, readers = [], operators = [], defaults }) {
        this.db = db;
        this.installationId = installationId;
        this.owners = owners;
        this.readers = readers;
        this.operators = operators;
        this.defaults = defaults;
        this.authorize = this.authorize.bind(this);
        this.read = this.read.bind(this);
        this.receipt = this.receipt.bind(this);
        this.checkRequest = this.checkRequest.bind(this);
        this.change = this.change.bind(this);
        if (typeof this.installationId !== 'string' || !/^[-a-zA-Z0-9_]{1,80}$/.test(this.installationId) || !Array.isArray(this.owners) || !this.owners.length || !Array.isArray(this.readers) || !Array.isArray(this.operators) || [...this.owners, ...this.readers, ...this.operators].some(x => typeof x !== 'string' || !x))
            throw Error('Explicit installation and owner bindings required');
        this.owners = [...this.owners];
        this.readers = [...this.readers];
        this.operators = [...this.operators];
        this.editors = new Set([...this.owners, ...this.operators]);
        this.baseline = validatePortalSettings(this.defaults);
        this.allowed = new Set([...this.owners, ...this.readers, ...this.operators]);
        this.db.exec(`CREATE TABLE IF NOT EXISTS portal_settings_revisions(installation_id TEXT NOT NULL,revision INTEGER NOT NULL,settings_json TEXT NOT NULL,actor TEXT NOT NULL,published_at TEXT NOT NULL,restored_from INTEGER,PRIMARY KEY(installation_id,revision));
 CREATE TABLE IF NOT EXISTS portal_settings_requests(installation_id TEXT NOT NULL,actor TEXT NOT NULL,request_id TEXT NOT NULL,operation TEXT NOT NULL,payload_hash TEXT NOT NULL,applied_revision INTEGER NOT NULL,PRIMARY KEY(installation_id,actor,request_id));`);
        this.latest = () => this.db.prepare('SELECT * FROM portal_settings_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 1').get(this.installationId);
        this.original = (actor, requestId) => this.db.prepare('SELECT operation,payload_hash,applied_revision FROM portal_settings_requests WHERE installation_id=? AND actor=? AND request_id=?').get(this.installationId, actor, requestId);
        this.publish = (actor, revision, settings, requestId = null) => this.change(actor, revision, 'publish', settings, requestId);
        this.restore = (actor, revision, target, requestId = null) => this.change(actor, revision, 'restore', target, requestId);
    }
    authorize(actor, write = false) { if (!(write ? this.editors.has(actor) : this.allowed.has(actor)))
        throw Object.assign(Error('These settings are not available for this account.'), { status: 403 }); }
    read(actor) { this.authorize(actor); const row = this.latest(); return { revision: row?.revision ?? 0, settings: row ? JSON.parse(row.settings_json) : structuredClone(this.baseline), saveScope: portalActorScope({ installationId: this.installationId, actor }), canEdit: this.editors.has(actor), publishedAt: row?.published_at ?? null, history: this.db.prepare('SELECT revision,published_at AS publishedAt,restored_from AS restoredFrom FROM portal_settings_revisions WHERE installation_id=? ORDER BY revision DESC LIMIT 20').all(this.installationId) }; }
    receipt(actor, requestId, row, duplicate) { return { ...this.read(actor), appliedRevision: row.applied_revision, duplicate, requestReceipt: { requestId, operation: row.operation, requestHash: row.payload_hash, appliedRevision: row.applied_revision } }; }
    checkRequest(actor, requestId) { this.authorize(actor); if (!requestToken(requestId))
        invalid('Use the original publish reference.'); const row = this.original(actor, requestId); return row ? this.receipt(actor, requestId, row, true) : null; }
    change(actor, expectedRevision, operation, input, requestId) {
        this.authorize(actor, true);
        if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
            invalid('Reload the saved settings before publishing.');
        if (requestId !== null && !requestToken(requestId))
            invalid('Use the original publish reference.');
        const request = operation === 'publish' ? { operation, expectedRevision, settings: validatePortalSettings(input) } : { operation, expectedRevision, restoreRevision: input };
        if (operation === 'restore' && (!Number.isSafeInteger(input) || input < 0))
            invalid('Choose a saved version.');
        const payloadHash = digest(request);
        this.db.exec('BEGIN IMMEDIATE');
        try {
            if (requestId !== null) {
                const previous = this.original(actor, requestId);
                if (previous) {
                    if (previous.payload_hash !== payloadHash)
                        throw Object.assign(Error('This original publish reference already belongs to a different change. Check its saved result before starting another.'), { status: 409 });
                    this.db.exec('COMMIT');
                    return this.receipt(actor, requestId, previous, true);
                }
            }
            const previous = this.latest();
            if ((previous?.revision ?? 0) !== expectedRevision)
                throw Object.assign(Error('Someone changed these settings. Reload them before publishing your draft.'), { status: 409 });
            let value = request.settings, restoredFrom = null;
            if (operation === 'restore') {
                restoredFrom = input;
                const target = this.db.prepare('SELECT settings_json FROM portal_settings_revisions WHERE installation_id=? AND revision=?').get(this.installationId, input);
                if (input !== 0 && !target)
                    throw Object.assign(Error('That saved version is not available.'), { status: 404 });
                value = input === 0 ? this.baseline : JSON.parse(target.settings_json);
            }
            const applied = expectedRevision + 1;
            this.db.prepare('INSERT INTO portal_settings_revisions VALUES(?,?,?,?,?,?)').run(this.installationId, applied, JSON.stringify(value), actor, new Date().toISOString(), restoredFrom);
            if (requestId !== null)
                this.db.prepare('INSERT INTO portal_settings_requests VALUES(?,?,?,?,?,?)').run(this.installationId, actor, requestId, operation, payloadHash, applied);
            this.db.exec('COMMIT');
            return requestId === null ? this.read(actor) : this.receipt(actor, requestId, { operation, payload_hash: payloadHash, applied_revision: applied }, false);
        }
        catch (e) {
            if (this.db.isTransaction)
                this.db.exec('ROLLBACK');
            throw e;
        }
    }
}
export function createPortalSettingsStore({ db, installationId, owners, readers = [], operators = [], defaults }) {
    return new PortalSettingsStore(arguments[0]);
}
