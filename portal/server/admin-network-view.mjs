/** Private installation metadata only. This module never runs commands or contacts devices. */
import { deriveAdminNetworkTopology } from './admin-network-topology.mjs';
const ID = /^[A-Za-z0-9][A-Za-z0-9._:@+-]{0,127}$/;
const blocked = /-----BEGIN|\bBearer\s|\b(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{10,}|\b(?:token|password|secret|api[_ -]?key)\s*[:=]/i;
const text = (v, max = 120) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max && !/[\x00-\x1f<>]/.test(v) && !blocked.test(v) ? v : null;
const id = v => typeof v === 'string' && ID.test(v) && !blocked.test(v) ? v : null;
const denied = () => { throw Object.assign(Error('This computer overview is not available for this account.'), { status: 403 }); };
function date(v) { if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(v) || !Number.isFinite(Date.parse(v)))
    return null; const [year, month, day, hour, minute, second] = v.slice(0, 19).split(/[-T:]/).map(Number); const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0), days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1] && hour < 24 && minute < 60 && second < 60 ? v : null; }
const unique = (rows, key) => { const counts = new Map(); for (const row of rows)
    counts.set(key(row), (counts.get(key(row)) ?? 0) + 1); return rows.filter(row => counts.get(key(row)) === 1); };
const bounded = v => Array.isArray(v) ? v.slice(0, 500) : [];
function freshness(observedAt, now, staleAfterMs) { if (!observedAt || Date.parse(observedAt) > now + 300000)
    return 'unknown'; return now - Date.parse(observedAt) > staleAfterMs ? 'stale' : 'current'; }
function observation(row, now, staleAfterMs) { const observedAt = date(row?.observedAt), source = text(row?.source); return { observedAt, source, freshness: source ? freshness(observedAt, now, staleAfterMs) : 'unknown' }; }
function displayState(value, obs, allowed) { if (obs.freshness !== 'current')
    return obs.freshness; if (!allowed.includes(value))
    return 'unknown'; return value; }
function provenance(v) { if (typeof v !== 'string' || v.length > 500 || blocked.test(v))
    return null; try {
    const u = new URL(v);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
        return null;
    return u.href;
}
catch {
    return null;
} }
function acknowledgment(row) { const name = text(row?.name), version = text(row?.version, 80), license = text(row?.license, 100), origin = provenance(row?.provenance), observedAt = date(row?.observedAt); if (row?.kind !== 'open-source-component' || !name || !version || !license || !origin || !observedAt)
    return null; return { name, version, license, provenance: origin, observedAt, noticeIncluded: row.noticeIncluded === true }; }
export class AdminNetworkView {
    constructor({ installationId, adminActors, allowedDeviceIds, deviceAssignments = [], agentAssignments = [], serviceLinks = [], readSnapshot, now = () => Date.now(), staleAfterMs = 900000 } = {}) {
        this.installationId = installationId;
        this.adminActors = adminActors;
        this.allowedDeviceIds = allowedDeviceIds;
        this.deviceAssignments = deviceAssignments;
        this.agentAssignments = agentAssignments;
        this.serviceLinks = serviceLinks;
        this.readSnapshot = readSnapshot;
        this.now = now;
        this.staleAfterMs = staleAfterMs;
        this.read = this.read.bind(this);
        this.valid = id(this.installationId) && Array.isArray(this.adminActors) && this.adminActors.length > 0 && this.adminActors.length <= 100 && this.adminActors.every(id) && new Set(this.adminActors).size === this.adminActors.length && Array.isArray(this.allowedDeviceIds) && this.allowedDeviceIds.length > 0 && this.allowedDeviceIds.length <= 100 && this.allowedDeviceIds.every(id) && new Set(this.allowedDeviceIds).size === this.allowedDeviceIds.length && typeof this.readSnapshot === 'function' && typeof this.now === 'function' && Number.isSafeInteger(this.staleAfterMs) && this.staleAfterMs >= 60000 && this.staleAfterMs <= 86400000;
        this.actors = new Set(this.valid ? this.adminActors : []);
        this.devices = new Set(this.valid ? this.allowedDeviceIds : []);
        this.assignments = new Map(unique(bounded(this.deviceAssignments).filter(a => this.devices.has(a?.deviceId) && text(a.label)), a => a.deviceId).map(a => [a.deviceId, { label: text(a.label), kind: ['cloud', 'windows', 'linux', 'mac', 'other'].includes(a.kind) ? a.kind : 'other', operatingPartner: text(a.operatingPartner), maintenancePaused: a.maintenancePaused === true }]));
        this.agents = unique(bounded(this.agentAssignments).filter(a => id(a?.agentId) && this.devices.has(a.deviceId) && text(a.label)), a => a.agentId).map(a => ({ agentId: a.agentId, deviceId: a.deviceId, label: text(a.label), role: text(a.role) }));
        this.links = [];
        if (!Array.isArray(this.serviceLinks) || this.serviceLinks.length > 100)
            throw Error('Invalid assigned service link configuration');
        this.linkIds = new Set();
        this.linkUrls = new Set();
        for (const row of this.serviceLinks) {
            if (!this.valid || !row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).sort().join(',') !== 'deviceId,href,id,label' || !id(row.id) || !text(row.label) || !this.devices.has(row.deviceId) || typeof row.href !== 'string' || row.href.length > 500 || blocked.test(row.href) || /[\u0000-\u0020<>\\]/.test(row.href))
                throw Error('Invalid assigned service link configuration');
            let target;
            try {
                target = new URL(row.href);
            }
            catch {
                throw Error('Invalid assigned service link configuration');
            }
            let decoded;
            try {
                decoded = decodeURIComponent(row.href);
            }
            catch {
                throw Error('Invalid assigned service link configuration');
            }
            if (target.protocol !== 'https:' || target.username || target.password || target.search || target.hash || row.href.includes('?') || row.href.includes('#') || /[\u0000-\u0020<>\\]/.test(decoded) || blocked.test(decoded) || /Bearer[ %]+|\b(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{10,}/i.test(decoded) || this.linkIds.has(row.id) || this.linkUrls.has(target.href))
                throw Error('Invalid assigned service link configuration');
            this.linkIds.add(row.id);
            this.linkUrls.add(target.href);
            this.links.push(Object.freeze({ id: row.id, label: row.label, href: target.href, deviceId: row.deviceId, nodeId: 'device:' + row.deviceId }));
        }
        this.canRead = actor => !!this.valid && this.actors.has(actor);
    }
    async read(actor) {
        if (!this.valid || !this.actors.has(actor))
            denied();
        const checkedAt = new Date(this.now()).toISOString(), time = Date.parse(checkedAt);
        let snapshot, collection = 'read';
        try {
            snapshot = await this.readSnapshot({ installationId: this.installationId, allowedDeviceIds: [...this.devices] });
            if (!snapshot || snapshot.installationId !== this.installationId || snapshot.schemaVersion !== 1) {
                collection = 'unavailable';
                snapshot = null;
            }
        }
        catch {
            collection = 'failed';
            snapshot = null;
        }
        const sourceRows = unique(bounded(snapshot?.devices).filter(d => this.devices.has(d?.deviceId)), d => d.deviceId);
        const rows = new Map(sourceRows.map(row => [row.deviceId, row]));
        const result = [...this.devices].map(deviceId => {
            const assignment = this.assignments.get(deviceId), row = rows.get(deviceId), obs = observation(row, time, this.staleAfterMs), paused = assignment?.maintenancePaused === true;
            const software = unique(bounded(row?.software).map(s => { const name = text(s?.name), version = text(s?.version, 80); if (!name)
                return null; const o = observation(s, time, this.staleAfterMs); return { name, version, ...o, state: displayState(s.state, o, ['running', 'stopped', 'installed', 'not-checked']) }; }).filter(Boolean), s => s.name);
            const assignedAgents = this.agents.filter(a => a.deviceId === deviceId).map(a => { const matches = bounded(row?.agents).filter(r => r?.agentId === a.agentId), r = matches.length === 1 ? matches[0] : null, o = observation(r, time, this.staleAfterMs); return { agentId: a.agentId, label: a.label, role: a.role, ...o, state: displayState(r?.state, o, ['active', 'idle', 'stopped']) }; });
            return { deviceId, label: assignment?.label ?? 'Assigned computer', kind: assignment?.kind ?? 'other', operatingPartner: assignment?.operatingPartner ?? null, maintenancePaused: paused, ...obs, state: paused ? 'paused' : displayState(row?.connectivity, obs, ['online', 'offline']), softwareCoverage: row?.softwareCoverage === 'complete' && obs.freshness === 'current' ? 'complete' : software.length ? 'partial' : 'not-checked', software, agents: assignedAgents };
        });
        const connections = unique(bounded(snapshot?.connections).filter(c => this.devices.has(c?.fromDeviceId) && this.devices.has(c?.toDeviceId) && c.fromDeviceId !== c.toDeviceId && text(c.label)).map(c => { const o = observation(c, time, this.staleAfterMs); return { fromDeviceId: c.fromDeviceId, toDeviceId: c.toDeviceId, label: text(c.label), ...o, state: displayState(c.state, o, ['reachable', 'configured', 'unreachable']) }; }), c => c.fromDeviceId + '|' + c.toDeviceId + '|' + c.label);
        const softwareAcknowledgments = unique(bounded(snapshot?.softwareAcknowledgments).map(acknowledgment).filter(Boolean), s => s.name + '|' + s.version);
        return { schemaVersion: 1, installationId: this.installationId, checkedAt, collection, devices: result, connections, softwareAcknowledgments, topology: deriveAdminNetworkTopology({ devices: result, connections }), resources: this.links.map(link => ({ ...link })), note: 'Assigned computers only. Connection checks do not prove completed business work. No changes were made.' };
    }
}
/**
 * Trusted config is server-owned, never selected by browser branding or request body.
 * readSnapshot receives only the explicit installation/device scope, after actor admission.
 * Assignments are setup facts; a collector cannot appoint an operator or an agent.
 */
export function createAdminNetworkView({ installationId, adminActors, allowedDeviceIds, deviceAssignments = [], agentAssignments = [], serviceLinks = [], readSnapshot, now = () => Date.now(), staleAfterMs = 900000 } = {}) {
    return new AdminNetworkView(arguments[0]);
}
