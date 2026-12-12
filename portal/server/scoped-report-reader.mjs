import { createHash } from 'node:crypto';
const token = v => typeof v === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(v);
export class ScopedReportReader {
    constructor({ installationId, canRead, read } = {}) {
        this.installationId = installationId;
        this.canRead = canRead;
        this.readDependency = read;
        this.read = this.read.bind(this);
        if (!token(this.installationId) || typeof this.canRead !== 'function' || typeof this.readDependency !== 'function')
            throw Error('Explicit report installation/reader required');
    }
    async read({ actor, id = null, method = 'GET' } = {}) {
        if (!token(actor) || this.canRead(actor) !== true)
            return { status: 403, body: { error: 'These reports are private.' } };
        if (method !== 'GET')
            return { status: 405, body: { error: 'Reports can only be read here.' } };
        if (id !== null && !/^[a-f0-9]{32}$/.test(id))
            return { status: 404, body: { error: 'That report is not available.' } };
        const result = await this.readDependency({ actor, id, method });
        if (result?.status !== 200)
            return result;
        const body = result.body;
        if (!body || body.installationId !== undefined && body.installationId !== this.installationId)
            throw Error('Report source installation mismatch');
        return { status: 200, body: { ...body, schema: id ? 'portal-report-body.v1' : 'portal-report-library.v1', installationId: this.installationId, saveScope: createHash('sha256').update(JSON.stringify({ actor, installationId: this.installationId })).digest('hex'), coverage: { complete: false, scope: 'saved-sent-report-register', message: 'Only readable saved reports for this office are included; omitted or older source records and current provider delivery have not been independently rechecked.' } } };
    }
}
/** Composition over an existing approved report reader; no source discovery. */
export function createScopedReportReader({ installationId, canRead, read } = {}) {
    return new ScopedReportReader(arguments[0]);
}
