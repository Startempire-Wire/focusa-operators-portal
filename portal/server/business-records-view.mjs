import { assertBusinessEvidence, emptyBusinessEvidence } from '../shared/business-evidence.mjs';
import { createHash } from 'node:crypto';
import { assertWorkerActivity, unavailableWorkerActivity } from '../shared/worker-activity.mjs';
const token = value => typeof value === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(value);
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
export class BusinessRecordsReader {
    constructor({ installationId, canRead, read, readActivity = null, readEvidence = null } = {}) {
        this.installationId = installationId;
        this.canRead = canRead;
        this.readDependency = read;
        this.readActivity = readActivity;
        this.readEvidence = readEvidence;
        this.read = this.read.bind(this);
        if (!token(this.installationId) || typeof this.canRead !== 'function' || typeof this.readDependency !== 'function' || this.readActivity !== null && typeof this.readActivity !== 'function' || this.readEvidence !== null && typeof this.readEvidence !== 'function')
            throw Error('Explicit business records installation and reader required');
    }
    async read(actor) {
        if (!token(actor) || this.canRead(actor) !== true)
            fail(403, 'These business records are not available for this account.');
        const view = await this.readDependency(actor);
        if (!view || typeof view !== 'object' || Array.isArray(view) || view.installationId !== undefined && view.installationId !== this.installationId || view.office?.installationId !== undefined && view.office.installationId !== this.installationId || typeof view.available !== 'boolean' || typeof view.current !== 'boolean' || typeof view.coverage !== 'string' || !['work', 'documents', 'upcoming'].every(key => Array.isArray(view[key])) || !view.office || !Array.isArray(view.office.items) || !Array.isArray(view.office.sources))
            fail(503, 'The connected business records could not be verified for this office.');
        const saveScope = createHash('sha256').update(JSON.stringify({ actor, installationId: this.installationId })).digest('hex');
        let activity = unavailableWorkerActivity(this.installationId, saveScope);
        if (this.readActivity)
            try {
                activity = assertWorkerActivity(await this.readActivity({ actor, installationId: this.installationId, saveScope }), this.installationId, saveScope);
            }
            catch { }
        let evidence = emptyBusinessEvidence(this.installationId, saveScope);
        if (this.readEvidence)
            try {
                evidence = assertBusinessEvidence(await this.readEvidence({ actor, installationId: this.installationId, saveScope }), this.installationId, saveScope);
            }
            catch { }
        // An unbound or read-only feed can omit its native revision. Fingerprint
        // this scoped view for display; this does not attest to source coverage.
        const revision = typeof view.revision === 'string' ? view.revision : createHash('sha256').update(JSON.stringify([saveScope, view])).digest('hex');
        return { ...view, revision, activity, evidence, schema: 'portal-business-records.v1', installationId: this.installationId, saveScope, recordCoverage: { complete: false, scope: 'connected-business-records', message: 'Only the connected sources represented by this office are included. Original dates and source qualifications are retained; this is not a complete business search or proof of completed work.' } };
    }
}
/** Trusted server composition only. Source bindings/session identity are never
 * selected by query, body or source text. Legacy business fields stay intact. */
export function createBusinessRecordsReader({ installationId, canRead, read, readActivity = null, readEvidence = null } = {}) {
    return new BusinessRecordsReader(arguments[0]);
}
