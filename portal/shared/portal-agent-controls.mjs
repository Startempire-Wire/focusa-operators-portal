import { EXTENDED_CONTROL_CATALOG, PortalExtendedControls, extendedPathAllowed } from './portal-extended-controls.mjs';
import { NOTIFICATION_OPERATION_DESCRIPTORS, NOTIFICATION_SCHEMA, NOTIFICATION_KINDS, NOTIFICATION_REVIEW_PATHS, assertNotificationPreferences, assertNotificationPublication } from './portal-notifications.mjs';
import { workforceAssignmentEqual } from './workforce-assignment.mjs';
import { assertBusinessEvidence, emptyBusinessEvidence } from './business-evidence.mjs';
import { assertWorkforceResult } from './workforce-contract.mjs';
import { assertWorkerActivity, unavailableWorkerActivity } from './worker-activity.mjs';
import { buildAgentBusinessProjection } from './agent-business-projection.mjs';
import { DEFAULT_PORTFOLIO, validatePortfolio } from './portal-portfolio.mjs';
import { assertCalendarSettings, assertMeetingShare, meetingRecipientValid } from './portal-calendar-settings.mjs';
import { assertCalendarSnapshot } from './portal-calendar.mjs';
import { buildBusinessOutlookEvidence } from './business-outlook-evidence.mjs';
import { validateBoardOrder } from './portal-board-order.mjs';
/** Browser-safe typed portal control contract. No credentials, providers or arbitrary HTTP. */
import { assertPortalSettingsPayload } from './portal-payload-limits.mjs';
import { portalGuideSectionSchema, portalGuideBlockSchema, portalGuideBlockPatchSchema, validateGuideBlock } from './portal-guide-blocks.mjs';
import { DEFAULT_GUIDE, validatePortalGuide } from './portal-guide.mjs';
import { validateWidgetLayout, BUSINESS_WIDGETS } from './business-widgets.mjs';
import { validateAppearance, DEFAULT_APPEARANCE } from './portal-appearance.mjs';
import { validateUpdates, DEFAULT_UPDATES } from './portal-updates.mjs';
import { validateContent, validateMenu, DEFAULT_CONTENT, MENU_ROUTES } from './portal-presentation.mjs';
const clone = v => JSON.parse(JSON.stringify(v));
export const canonicalPortalIntent = v => JSON.stringify(v, (_k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
export async function portalIntentHash(value) { const bytes = new TextEncoder().encode(canonicalPortalIntent(value)); return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join(''); }
const str = (max = 100, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
const num = (min = 0, max = Number.MAX_SAFE_INTEGER) => ({ type: 'integer', minimum: min, maximum: max });
const en = values => ({ type: 'string', enum: values });
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const array = (items, maxItems, minItems = 0) => ({ type: 'array', items, maxItems, minItems });
const revision = num(), requestId = { ...str(120), pattern: '^[-A-Za-z0-9@._+]+$' }, token = { ...str(80), pattern: '^[-A-Za-z0-9_]+$' };
const link = obj({ label: str(), description: str(), href: str(500), icon: en(['work', 'knowledge', 'today', 'briefings']) });
const menu = array(obj({ href: en(MENU_ROUTES), label: str(40), visible: { type: 'boolean' } }), MENU_ROUTES.length, MENU_ROUTES.length - 1);
const contentFields = { homeTitle: str(100, 0), homeIntro: str(600, 0), helpTitle: str(100, 0), helpBody: str(3000, 0), contactEmail: str(200, 0), contactPhone: str(32, 0) };
const appearanceFields = { background: en(['plain', 'dots', 'grid', 'glow']), typography: en(['modern', 'humanist']), corners: en(['soft', 'rounded']) };
const updatesFields = { refreshSeconds: { type: 'integer', enum: [10, 30, 60, 120, 300] } };
const brandFields = { businessName: str(), portalName: str(), assistantName: str(), tagline: str(), logo: str(350000), accentColor: { ...str(7), pattern: '^#[a-fA-F0-9]{6}$' } };
const officeFields = { locale: str(), timeZone: str() };
const guideSection = portalGuideSectionSchema();
const guideFields = { mode: en(['configured', 'legacy']), title: str(160), intro: str(1200, 0) }, guide = obj({ ...guideFields, sections: array(guideSection, 24) });
const portfolioFields = { title: str(80), intro: str(600, 0), defaultSection: en(['portfolio', 'leverage', 'workforce', 'decisions', 'hindsight']), layout: en(['cards', 'list']), showSourceDates: { type: 'boolean' }, sections: array(obj({ id: en(['portfolio', 'leverage', 'workforce', 'decisions', 'hindsight']), label: str(40), visible: { type: 'boolean' } }), 5, 5) };
const settings = obj({ ...brandFields, ...officeFields, links: array(link, 8), menu, content: obj(contentFields), appearance: obj(appearanceFields), updates: obj(updatesFields), guide, portfolio: obj(portfolioFields) }, [...Object.keys(brandFields).filter(key => key !== 'portalName'), ...Object.keys(officeFields), 'links']);
const configFields = { title: str(80), showMetric: { type: 'boolean' }, collapsed: { type: 'boolean' }, limit: num(1, 20), mobileLimit: num(1, 20), period: en(['7d', '30d', 'quarter', 'year']) };
const instance = obj({ id: token, typeId: en(BUSINESS_WIDGETS.map(d => d.id)), x: num(0, 11), y: num(0, 1000), w: num(3, 12), h: num(2, 12), config: obj(configFields, []) });
const write = (fields) => obj({ expectedRevision: revision, requestId, ...fields });
const specs = [];
function add(name, title, resource, inputSchema, operation, readOnly = false, technical = false) { specs.push({ name, title, description: title, resource, inputSchema, operation, readOnly, technical }); }
for (const [name, title, resource] of [['settings.read', 'Read saved business settings', 'settings'], ['board.read', 'Read business cards and available sources', 'board'], ['predictions.read', 'Read forecast history and business outlook', 'predictions'], ['network.read', 'Read the assigned technical computer overview', 'network']])
    add(name, title, resource, obj({}), 'read', true, resource === 'network');
add('calendar.read', 'Read the connected calendar with original event times and explicit coverage', 'calendar', obj({}), 'read', true);
for (const [name, title] of [['calendar.settings.read', 'Read selected calendars, authorized source catalog and meeting page'], ['calendar.catalog.read', 'Read calendars authorized by this office’s connected provider'], ['meetings.bindings.read', 'Read verified meeting pages and their calendar underlay']])
    add(name, title, 'calendar-settings', obj({}), 'read', true);
add('calendar.settings.request.read', 'Check an original calendar connection change', 'calendar-settings', obj({ requestId }), 'request', true);
add('meetings.share.reconcile', 'Reconcile the original email against governed provider evidence; never send again', 'meeting-share', obj({ requestId }), 'request', true);
add('meetings.share.request.read', 'Check an original meeting-link email', 'meeting-share', obj({ requestId }), 'request', true);
for (const action of ['add', 'remove'])
    add('calendar.connection.' + action, action === 'add' ? 'Add an already-authorized calendar to this portal' : 'Remove a calendar from this portal', 'calendar-settings', write({ calendarId: str(120) }), 'calendar-' + action);
add('calendar.connection.select', 'Choose the authorized calendars shown in this portal', 'calendar-settings', write({ calendarIds: array(str(120), 6) }), 'calendar-select');
add('meetings.binding.select', 'Choose an already-verified meeting page', 'calendar-settings', write({ meetingBindingId: { type: ['string', 'null'], maxLength: 120, minLength: 1 } }), 'meeting-select');
add('meetings.share.prepare', 'Prepare a recipient-specific meeting-link message for review; do not send', 'meeting-share', obj({ recipient: str(254) }), 'share-prepare', true);
add('meetings.share.send', 'Send exactly the reviewed meeting link through the governed sender', 'meeting-share', write({ recipient: str(254), shareHash: { ...str(64), pattern: '^[a-f0-9]{64}$' } }), 'share-send');
const notificationPreferencesSchema = obj({ version: { type: 'integer', enum: [1] }, enabled: { type: 'boolean' }, categories: obj(Object.fromEntries(['progress', 'completion', 'failure', 'decision', 'technical'].map(k => [k, { type: 'boolean' }]))), quietEnabled: { type: 'boolean' }, quietStart: { ...str(5), pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$' }, quietEnd: { ...str(5), pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$' }, durationSeconds: num(5, 30), placement: en(['top', 'bottom']), technicalMode: { type: 'boolean' } });
const notificationPublicationSchema = obj({ eventId: str(160), kind: en(Object.keys(NOTIFICATION_KINDS)), sourceRef: str(500), transitionRef: str(500), observedAt: str(40), severity: en(['important', 'urgent']), href: en(NOTIFICATION_REVIEW_PATHS) });
for (const descriptor of NOTIFICATION_OPERATION_DESCRIPTORS) {
    const schema = clone(descriptor.inputSchema);
    if (schema.properties.preferences)
        schema.properties.preferences = notificationPreferencesSchema;
    if (schema.properties.event)
        schema.properties.event = notificationPublicationSchema;
    add(descriptor.name, descriptor.title, 'notifications', schema, 'notification-' + descriptor.operation, descriptor.readOnly, descriptor.technicalScope === true);
}
add('evidence.scopes', 'Read assigned evidence workstreams', 'evidence', obj({}), 'evidence-scopes', true);
add('evidence.list', 'Read native evidence for one assigned workstream', 'evidence', obj({ streamId: requestId, cursor: str(2000) }, ['streamId']), 'evidence-list', true);
add('evidence.read', 'Read one native evidence revision and screenshot references', 'evidence', obj({ streamId: requestId, artifactRef: str(500), revision: num(1) }), 'evidence-read', true);
add('reports.list', 'Read the saved report library with original send dates and incomplete coverage', 'reports', obj({}), 'read', true);
add('reports.read', 'Retrieve one saved report body and its recorded provenance', 'reports', obj({ id: { ...str(32), pattern: '^[a-f0-9]{32}$' } }), 'report', true);
add('records.search', 'Search metadata in this account’s connected business-record snapshot only', 'records', obj({ query: str(240), limit: num(1, 100) }, ['query']), 'search', true);
add('workforce.diagnostics.read', 'Read scoped native workspace diagnostics and admitted next actions', 'workforce', obj({ requestId, originActor: str(120) }, []), 'workforce-diagnostics', true);
add('workforce.resources.read', 'Read current processor, memory, storage and admitted worker capacity', 'workforce', obj({}), 'workforce-resources', true);
add('workforce.catalog.read', 'Read available worker templates and current assignments', 'workforce', obj({}), 'workforce-catalog', true);
add('workforce.assign', 'Start one bounded assignment using an available template', 'workforce', obj({ requestId, templateId: en(['EAA-01', 'SUP-01', 'COM-01', 'RES-01', 'DOC-01']), task: str(6000), contextId: str(180), assignment: obj({ desiredOutcome: str(1000), acceptanceCriteria: array(str(500), 8, 1), sourceNotes: str(4000, 0) }) }, ['requestId', 'templateId', 'task']), 'workforce-assign');
add('workforce.assignment.read', 'Check the original worker assignment and its result', 'workforce', obj({ requestId, originActor: str(120) }, ['requestId']), 'workforce-assignment', true);
add('workforce.steer', 'Steer the exact retained running worker without starting another', 'workforce', obj({ requestId, originActor: str(120), controlRequestId: requestId, text: str(3000) }, ['requestId', 'controlRequestId', 'text']), 'workforce-steer');
add('workforce.cancel', 'Request cancellation of the original worker assignment', 'workforce', obj({ requestId, originActor: str(120) }, ['requestId']), 'workforce-cancel');
add('business.portfolio.read', 'Read the scoped portfolio availability and connected reference records; do not infer business membership', 'records', obj({}), 'portfolio-read', true);
add('records.read', 'Read connected business records with original dates and incomplete source coverage', 'records', obj({}), 'read', true);
add('outlook.evidence.read', 'Read dated business evidence and upcoming records, not predictions or completed outcomes', 'records', obj({ horizonDays: { type: 'integer', enum: [7, 30, 90] } }, []), 'outlook-evidence', true);
add('insights.read', 'Read source-qualified insight cards on the saved readable board', 'board', obj({}), 'insights', true);
for (const resource of ['settings', 'board', 'predictions'])
    add(resource + '.request.read', 'Check an original ' + resource + ' change', resource, obj({ requestId }), 'request', true);
const sourceId = { type: 'string', minLength: 1, maxLength: 120, pattern: '^[A-Za-z0-9][-A-Za-z0-9._:]*$' }, nullableSourceId = { ...sourceId, type: ['string', 'null'] };
add('recovery.read', 'Read plain business recovery status and assigned operator receipts', 'recovery', obj({}), 'read', true);
add('recovery.tick', 'Run one bounded assigned-operator watch', 'recovery', write({}), 'tick', false, true);
add('recovery.request.read', 'Check an original technical recovery admission', 'recovery', obj({ requestId }), 'request', true);
for (const operation of ['check', 'repair', 'reconcile'])
    add('recovery.' + operation, 'Request registered technical ' + operation + ' with the assigned operator', 'recovery', write({ functionId: { ...str(120), pattern: '^[-A-Za-z0-9._:@+]+$' } }), operation, false, true);
add('connections.read', 'Read approved business connections and their current checks', 'connections', obj({}), 'read', true);
add('connections.request.read', 'Check an original connection selection', 'connections', obj({ requestId }), 'request', true);
add('connections.save', 'Save one approved card connection selection', 'connections', write({ selection: obj({ typeId: en(BUSINESS_WIDGETS.map(d => d.id)), sourceId: nullableSourceId, optionId: nullableSourceId, enabled: { type: 'boolean' }, refreshSeconds: { type: 'integer', enum: [30, 60, 120, 300, 900] } }) }), 'save');
const bankRequest = obj({sourceId, optionId:sourceId, requestId:{...str(120),pattern:'^[A-Za-z0-9_.:-]+$'}});
add('connections.refresh-cash', 'Read the selected bank connection now without scheduling', 'connections', bankRequest, 'refresh-cash');
add('connections.refresh-cash.read', 'Check an original bank request without contacting the bank', 'connections', bankRequest, 'refresh-cash-receipt', true);
add('connections.check', 'Run one bounded approved connection read check', 'connections', obj({ sourceId, optionId: sourceId }), 'check', true);
const predictionToken = { ...str(120), pattern: '^[-A-Za-z0-9@._+]+$' }, predictionDate = { ...str(24), pattern: '^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(?:\\.\\d{3})?Z$' };
const predictionFact = obj({ label: str(180), reference: { ...str(500), pattern: '^[-A-Za-z0-9:._/]+$' }, observedAt: predictionDate });
const predictionIssue = obj({ id: predictionToken, seriesId: predictionToken, version: num(1), replacesId: predictionToken, target: str(600), checkDate: predictionDate, probability: { type: 'number', minimum: 0, maximum: 1 }, recommendedAction: str(600), why: str(1000), sourceFacts: array(predictionFact, 20, 1) }, ['id', 'seriesId', 'version', 'target', 'checkDate', 'probability', 'recommendedAction', 'why', 'sourceFacts']);
const predictionWrite = fields => obj({ expectedSequence: num(), requestId, ...fields });
add('predictions.issue', 'Issue a sourced forecast or its next preserved version', 'predictions', predictionWrite({ input: predictionIssue }), 'issue');
add('predictions.outcome', 'Record a reviewer outcome with dated evidence, not independent verification', 'predictions', predictionWrite({ predictionId: predictionToken, input: obj({ result: en(['yes', 'no', 'not-clear', 'disputed']), summary: str(1000), observedAt: predictionDate, evidence: array(predictionFact, 20, 1) }) }), 'outcome');
add('predictions.helpfulness', 'Record the signed-in business owner’s usefulness rating, not forecast accuracy', 'predictions', predictionWrite({ predictionId: predictionToken, input: obj({ rating: num(1, 5), comment: str(1000) }, ['rating']) }), 'helpfulness');
add('settings.publish', 'Publish a complete saved-settings revision', 'settings', write({ settings }), 'publish');
add('settings.restore', 'Restore a saved settings revision', 'settings', write({ restoreRevision: revision }), 'restore');
for (const [group, fields] of [['branding', brandFields], ['office', officeFields], ['content', contentFields], ['appearance', appearanceFields], ['updates', updatesFields], ['portfolio', portfolioFields]])
    add('settings.' + group + '.patch', 'Publish selected ' + group + ' settings', 'settings', write({ patch: { ...obj(fields, []), minProperties: 1 } }), 'patch:' + group);
for (const [group, value] of [['menu', menu], ['links', array(link, 8)], ['guide', guide]])
    add('settings.' + group + '.replace', 'Publish the complete ' + group + ' list', 'settings', write({ value }), 'replace:' + group);
add('settings.guide.patch', 'Edit the guide title and introduction', 'settings', write({ patch: { ...obj(guideFields, []), minProperties: 1 } }), 'guide-patch');
add('settings.guide.section.add', 'Add one plain-text guide section', 'settings', write({ value: guideSection }), 'guide-add');
add('settings.guide.section.patch', 'Edit one saved guide section', 'settings', write({ id: guideSection.properties.id, patch: { ...obj({ title: guideSection.properties.title, kind: guideSection.properties.kind, body: guideSection.properties.body, blocks: guideSection.properties.blocks }, []), minProperties: 1 } }), 'guide-section-patch');
add('settings.guide.section.remove', 'Remove one guide section', 'settings', write({ id: guideSection.properties.id }), 'guide-remove');
add('settings.guide.reorder', 'Reorder all saved guide sections', 'settings', write({ order: array(guideSection.properties.id, 24) }), 'guide-order');
const guideBlock = portalGuideBlockSchema(), guideBlockPatch = portalGuideBlockPatchSchema(), guidePartId = guideSection.properties.id;
add('settings.guide.block.add', 'Add one styled guide part', 'settings', write({ sectionId: guidePartId, value: guideBlock, index: num(0, 119) }), 'guide-block-add');
// Position is optional. All other writes retain the original revision and request reference.
specs[specs.length - 1].inputSchema.required = ['expectedRevision', 'requestId', 'sectionId', 'value'];
add('settings.guide.block.patch', 'Edit selected text and formatting in one guide part', 'settings', write({ sectionId: guidePartId, id: guidePartId, patch: guideBlockPatch }), 'guide-block-patch');
add('settings.guide.block.remove', 'Remove one styled guide part', 'settings', write({ sectionId: guidePartId, id: guidePartId }), 'guide-block-remove');
add('settings.guide.block.reorder', 'Reorder every styled part in one guide section', 'settings', write({ sectionId: guidePartId, order: array(guidePartId, 120, 1) }), 'guide-block-order');
add('settings.menu.item.patch', 'Rename or show one approved menu entry', 'settings', write({ href: en(MENU_ROUTES), patch: { ...obj({ label: str(40), visible: { type: 'boolean' } }, []), minProperties: 1 } }), 'menu-patch');
add('settings.menu.reorder', 'Reorder all approved office menu entries', 'settings', write({ order: array(en(MENU_ROUTES), MENU_ROUTES.length, MENU_ROUTES.length) }), 'menu-order');
add('settings.links.item.add', 'Add one secure business service link', 'settings', write({ value: link }), 'link-add');
add('settings.links.item.patch', 'Change selected fields of one business service link', 'settings', write({ index: num(0, 7), patch: { ...obj(link.properties, []), minProperties: 1 } }), 'link-patch');
add('settings.links.item.remove', 'Remove one business service link from the saved presentation', 'settings', write({ index: num(0, 7) }), 'link-remove');
add('board.order.set', 'Choose automatic priority order or a saved manual order', 'board', write({ order: obj({ mode: en(['automatic', 'manual']), manualOrder: array(token, 24) }) }), 'order');
add('board.layout.save', 'Save the complete card layout', 'board', write({ widgets: array(instance, 24) }), 'layout');
add('board.widget.configure', 'Change one card’s display settings', 'board', write({ widgetId: token, patch: { ...obj(configFields, []), minProperties: 1 } }), 'configure');
add('board.widget.move', 'Move one card within the grid', 'board', write({ widgetId: token, x: num(0, 11), y: num(0, 1000) }), 'move');
add('board.widget.resize', 'Resize one card within its limits', 'board', write({ widgetId: token, w: num(3, 12), h: num(2, 12) }), 'resize');
add('board.widget.add', 'Add a card whose business source is connected', 'board', write({ widget: instance }), 'add');
add('board.widget.remove', 'Remove one saved card from the layout', 'board', write({ widgetId: token }), 'remove');
add('board.restore', 'Restore a saved card layout', 'board', write({ restoreRevision: revision }), 'restore');
add('board.feedback', 'Record an assigned agent’s work note, not a verified metric', 'board', write({ feedback: obj({ widgetId: token, text: str(2000), status: en(['note', 'working', 'waiting', 'needs-owner', 'reported-complete']), nextAction: str(500) }, ['widgetId', 'text', 'status']) }), 'feedback');
export const PORTAL_CONTROL_CATALOG = Object.freeze([...specs, ...EXTENDED_CONTROL_CATALOG].map(s => Object.freeze(s)));
export const portalControlCatalog = ({ technicalScope = false } = {}) => clone(PORTAL_CONTROL_CATALOG.filter(s => !s.technical || technicalScope));
const fail = (code, message, status = 400) => { throw Object.assign(Error(message), { code, status }); };
export function validatePortalControlInput(command, input, { technicalScope = false } = {}) {
    const spec = PORTAL_CONTROL_CATALOG.find(s => s.name === command);
    if (!spec || spec.technical && !technicalScope)
        fail('control_not_allowed', 'This portal control is not available for this operating context.', 403);
    function check(s, v) {
        if (Array.isArray(s.type)) {
            if (v === null && s.type.includes('null'))
                return;
            s = { ...s, type: s.type.find(t => t !== 'null') };
        }
        if (s.type === 'object') {
            if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !Object.hasOwn(s.properties, k)) || (s.required ?? []).some(k => !Object.hasOwn(v, k)) || Object.keys(v).length < (s.minProperties ?? 0))
                fail('invalid_control_input', 'Use only the listed fields for this portal control.');
            for (const [k, x] of Object.entries(v))
                check(s.properties[k], x);
        }
        else if (s.type === 'array') {
            if (!Array.isArray(v) || v.length < (s.minItems ?? 0) || v.length > s.maxItems)
                fail('invalid_control_input', 'Check the number of items.');
            for (const x of v)
                check(s.items, x);
        }
        else if (s.type === 'string') {
            if (typeof v !== 'string' || v.length < (s.minLength ?? 0) || v.length > s.maxLength || s.pattern && !new RegExp(s.pattern).test(v))
                fail('invalid_control_input', 'Check the text or original request reference.');
        }
        else if (s.type === 'integer') {
            if (!Number.isSafeInteger(v) || v < (s.minimum ?? Number.MIN_SAFE_INTEGER) || v > (s.maximum ?? Number.MAX_SAFE_INTEGER))
                fail('invalid_control_input', 'Use an allowed whole number.');
        }
        else if (s.type === 'number') {
            if (typeof v !== 'number' || !Number.isFinite(v) || v < (s.minimum ?? -Infinity) || v > (s.maximum ?? Infinity))
                fail('invalid_control_input', 'Use a finite number within the listed range.');
        }
        else if (s.type === 'boolean' && typeof v !== 'boolean')
            fail('invalid_control_input', 'Use true or false.');
        if (s.enum && !s.enum.includes(v))
            fail('invalid_control_input', 'Choose one of the listed values.');
    }
    check(spec.inputSchema, input);
    if (['share-prepare', 'share-send'].includes(spec.operation) && !meetingRecipientValid(input.recipient))
        fail('invalid_control_input', 'Enter one email address without spaces, headers or extra recipients.');
    if (spec.resource === 'settings')
        assertPortalSettingsPayload(input);
    return spec;
}
const paths = { notifications: '/api/chat/notifications?operation=preferences', workforce: '/api/chat/workforce', 'calendar-settings': '/api/chat/calendar/settings', 'meeting-share': '/api/chat/calendar/share', evidence: '/api/chat/evidence', reports: '/api/chat/reports', calendar: '/api/chat/calendar', records: '/api/chat/business', settings: '/api/chat/portal-settings', board: '/api/chat/widget-board', connections: '/api/chat/portal-settings?section=connections', recovery: '/api/chat/portal-settings?section=recovery', predictions: '/api/chat/predictions', network: '/api/chat/technical/network' };
function validateSettingsIntent(value) {
    validatePortalControlInput('settings.publish', { expectedRevision: 0, requestId: 'local-shape-check', settings: value });
    for (const key of ['businessName', 'assistantName', 'tagline', 'locale', 'timeZone'])
        if (!value[key].trim() || /[\x00-\x1f<>]/.test(value[key]))
            fail('invalid_control_input', 'Use plain business settings text.');
    if (value.portalName !== undefined && (!value.portalName.trim() || /[\x00-\x1f<>]/.test(value.portalName)))
        fail('invalid_control_input', 'Use a plain portal name.');
    if (value.portfolio)
        validatePortfolio(value.portfolio);
    if (value.guide)
        validatePortalGuide(value.guide);
    try {
        new Intl.DateTimeFormat(value.locale, { timeZone: value.timeZone });
    }
    catch {
        fail('invalid_control_input', 'Choose a valid language and office timezone.');
    }
    for (const link of value.links) {
        let url;
        try {
            url = new URL(link.href);
        }
        catch {
            fail('invalid_control_input', 'Use a secure service-link address.');
        }
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || /[\x00-\x1f<>]/.test(link.label + link.description))
            fail('invalid_control_input', 'Use secure service links without credentials or extra parameters.');
    }
    if (!/^\/icons\/[A-Za-z0-9._-]+\.(?:svg|png)$/.test(value.logo)) {
        if (!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.logo))
            fail('invalid_control_input', 'Use an approved icon or a small PNG logo.');
        let bytes;
        try {
            bytes = Uint8Array.from(globalThis.atob(value.logo.slice(22)), c => c.charCodeAt(0));
        }
        catch {
            fail('invalid_control_input', 'The PNG logo could not be read.');
        }
        const hex = v => [...v].map(b => b.toString(16).padStart(2, '0')).join(''), u32 = n => new DataView(bytes.buffer).getUint32(n);
        if (bytes.length < 45 || bytes.length > 262144 || hex(bytes.slice(0, 8)) !== '89504e470d0a1a0a' || hex(bytes.slice(12, 16)) !== '49484452' || u32(16) < 1 || u32(16) > 1024 || u32(20) < 1 || u32(20) > 1024 || hex(bytes.slice(-12)) !== '0000000049454e44ae426082')
            fail('invalid_control_input', 'Use a PNG under256KB and at most1024 by1024 pixels.');
    }
}
/** Validate the native registry projection, never infer delivery or closure from a capture. */
function assertEvidenceRead(v, operation, input, installationId) {
    const bad = () => fail('invalid_control_response', 'The evidence does not match this signed-in workstream.', 502);
    const text = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\x00-\x1f]/.test(x), hash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x), stamp = x => typeof x === 'string' && Number.isFinite(Date.parse(x));
    const row = r => r && text(r.artifactRef, 500) && Number.isSafeInteger(r.revision) && r.revision > 0 && text(r.title, 500) && typeof r.summary === 'string' && r.summary.length <= 2000 && hash(r.manifestSha256) && stamp(r.capturedAt) && stamp(r.observedAt) && ['pending', 'passed', 'failed', 'blocked', 'indeterminate', 'disputed'].includes(r.verification) && ['local', 'lan', 'tailnet', 'private_team', 'unlisted', 'public_safe'].includes(r.access) && ['none', 'redacted', 'blocked', 'public_safe'].includes(r.redaction) && ['ineligible', 'blocked', 'stale', 'eligible_for_closure', 'completed', 'reopened'].includes(r.closure) && r.delivery === 'not-checked' && text(r.truthNotice, 2000);
    if (!v || v.schema !== 'portal-evidence.v1' || !text(v.installationId, 120) || installationId && v.installationId !== installationId || !hash(v.saveScope) || !stamp(v.checkedAt) || v.operation !== operation)
        bad();
    if (operation === 'scopes') {
        if (!Array.isArray(v.streams) || v.streams.length > 100 || v.streams.some(r => !r || !/^[-A-Za-z0-9@._+]{1,120}$/.test(r.id) || !text(r.label, 500) || r.recordId !== undefined && !text(r.recordId, 500)) || new Set(v.streams.map(r => r.id)).size !== v.streams.length)
            bad();
    }
    else if (operation === 'list') {
        if (v.streamId !== input.streamId || !stamp(v.sourceObservedAt) || !['ready', 'stale_index', 'corrupt_index', 'rebuilding', 'degraded'].includes(v.indexState) || !Number.isSafeInteger(v.indexRevision) || v.indexRevision < 0 || v.nextCursor !== null && !text(v.nextCursor, 2000) || !Array.isArray(v.rows) || v.rows.length > 25 || v.rows.some(r => !row(r)) || new Set(v.rows.map(r => JSON.stringify([r.artifactRef, r.revision]))).size !== v.rows.length || v.coverage?.complete !== false || !text(v.coverage?.message, 2000))
            bad();
    }
    else if (operation === 'read') {
        if (v.streamId !== input.streamId || !row(v.evidence) || v.evidence.artifactRef !== input.artifactRef || v.evidence.revision !== input.revision || !Array.isArray(v.assets) || v.assets.length > 200 || v.assets.some(a => !a || !hash(a.sha256) || !['image/png', 'image/jpeg', 'image/webp'].includes(a.mediaType) || !Number.isSafeInteger(a.bytes) || a.bytes < 1 || a.bytes > 16777216 || typeof a.altText !== 'string' || a.altText.length > 500 || typeof a.verificationClass !== 'string' || a.verificationClass.length > 100) || v.evidence.redaction === 'blocked' && v.assets.length !== 0 || v.packageState !== 'not-checked' || !text(v.packageMessage, 2000))
            bad();
    }
    else
        bad();
    return v;
}
function readShape(resource, v, installationId) {
    if (resource === 'notifications') {
        if (!v || v.schema !== NOTIFICATION_SCHEMA || typeof v.installationId !== 'string' || !v.installationId || installationId && v.installationId !== installationId || typeof v.saveScope !== 'string' || !/^[a-f0-9]{64}$/.test(v.saveScope) || !['events', 'preferences', 'event', 'not-found', 'acknowledged', 'published'].includes(v.kind) || typeof v.technicalAuthorized !== 'boolean')
            fail('invalid_control_response', 'The updates could not be verified for this office.', 502);
        const event = e => { if (!e || e.schema !== NOTIFICATION_SCHEMA || typeof e.id !== 'string' || !/^notification:[a-f0-9]{40}$/.test(e.id) || !Number.isSafeInteger(e.sequence) || e.sequence < 1 || !Object.hasOwn(NOTIFICATION_KINDS, e.kind) || e.category !== NOTIFICATION_KINDS[e.kind].category || e.audience !== NOTIFICATION_KINDS[e.kind].audience || e.title !== NOTIFICATION_KINDS[e.kind].title || e.summary !== NOTIFICATION_KINDS[e.kind].summary || e.verified !== true || !NOTIFICATION_REVIEW_PATHS.includes(e.href) || !['important', 'urgent'].includes(e.severity) || !Number.isFinite(Date.parse(e.observedAt)) || !Number.isFinite(Date.parse(e.recordedAt)) || e.acknowledgedAt !== null && !Number.isFinite(Date.parse(e.acknowledgedAt)) || e.audience === 'technical' && v.technicalAuthorized !== true)
            fail('invalid_control_response', 'The source-backed update could not be verified.', 502); };
        if (v.kind === 'preferences') {
            if (!Number.isSafeInteger(v.revision) || v.revision < 0)
                fail('invalid_control_response', 'The saved update settings could not be verified.', 502);
            try {
                assertNotificationPreferences(v.preferences);
            }
            catch {
                fail('invalid_control_response', 'The saved update settings could not be verified.', 502);
            }
            if (!v.technicalAuthorized && (v.preferences.technicalMode || v.preferences.categories.technical))
                fail('invalid_control_response', 'Technical update access was not verified.', 502);
        }
        if (v.kind === 'events') {
            if (!Array.isArray(v.events) || v.events.length > 100 || !Number.isSafeInteger(v.nextSequence) || v.nextSequence < 0 || typeof v.hasMore !== 'boolean' || typeof v.historyTruncated !== 'boolean' || typeof v.coverage !== 'string')
                fail('invalid_control_response', 'The update history could not be verified.', 502);
            v.events.forEach(event);
            if (v.events.some((e, i) => e.sequence > v.nextSequence || i > 0 && e.sequence <= v.events[i - 1].sequence))
                fail('invalid_control_response', 'The update history order could not be verified.', 502);
        }
        if (['event', 'acknowledged'].includes(v.kind))
            event(v.event);
        if (v.kind === 'not-found' && v.event !== null)
            fail('invalid_control_response', 'The update reference could not be verified.', 502);
        return v;
    }
    if (['calendar-settings', 'meeting-share'].includes(resource))
        return assertCalendarSettings(v, installationId);
    if (resource === 'calendar')
        return assertCalendarSnapshot(v, installationId);
    if (['reports', 'report'].includes(resource)) {
        if (!v || v.schema !== (resource === 'report' ? 'portal-report-body.v1' : 'portal-report-library.v1') || typeof v.installationId !== 'string' || !v.installationId || installationId && v.installationId !== installationId || typeof v.saveScope !== 'string' || !/^[a-f0-9]{64}$/.test(v.saveScope) || v.coverage?.complete !== false || v.coverage?.scope !== 'saved-sent-report-register' || typeof v.coverage?.message !== 'string' || v.historical !== true)
            fail('invalid_control_response', 'The saved reports could not be verified for this office.', 502);
        const metadata = r => r && /^[a-f0-9]{32}$/.test(r.id) && ['morning', 'weekly', 'weekend'].includes(r.kind) && typeof r.title === 'string' && r.title.length <= 500 && /^\d{4}-\d{2}-\d{2}$/.test(r.reportDate) && typeof r.sentAt === 'string' && Number.isFinite(Date.parse(r.sentAt));
        if (resource === 'reports' && (!Array.isArray(v.reports) || v.reports.length > 90 || v.reports.some(r => !metadata(r)) || !Number.isSafeInteger(v.total) || v.total < v.reports.length || !Number.isSafeInteger(v.omitted) || v.omitted < 0 || !Number.isFinite(Date.parse(v.checkedAt))))
            fail('invalid_control_response', 'The saved report library could not be verified.', 502);
        if (resource === 'report' && (!metadata(v) || typeof v.text !== 'string' || !v.text.trim() || v.text.length > 300000 || !/^[a-f0-9]{64}$/.test(v.bodySha256) || v.provenance?.basis !== 'saved-sent-report-register' || v.provenance?.sourceState !== 'sent_verified' || !['matches-recorded-sha256', 'original-hash-not-recorded'].includes(v.provenance?.bodyIntegrity) || v.provenance?.deliveryRechecked !== false))
            fail('invalid_control_response', 'The saved report body and provenance could not be verified.', 502);
    }
    if (resource === 'records' && (!v || v.schema !== 'portal-business-records.v1' || typeof v.installationId !== 'string' || !v.installationId || installationId && v.installationId !== installationId || typeof v.saveScope !== 'string' || !/^[a-f0-9]{64}$/.test(v.saveScope) || typeof v.available !== 'boolean' || typeof v.current !== 'boolean' || typeof v.coverage !== 'string' || !['work', 'documents', 'upcoming'].every(key => Array.isArray(v[key])) || !v.office || !Array.isArray(v.office.items) || !Array.isArray(v.office.sources) || v.office.installationId !== undefined && v.office.installationId !== v.installationId || v.recordCoverage?.complete !== false || v.recordCoverage?.scope !== 'connected-business-records' || typeof v.recordCoverage?.message !== 'string'))
        fail('invalid_control_response', 'The connected business records could not be verified for this office.', 502);
    if (resource === 'records') {
        if (v.activity !== undefined)
            assertWorkerActivity(v.activity, v.installationId, v.saveScope);
        if (v.evidence !== undefined)
            assertBusinessEvidence(v.evidence, v.installationId, v.saveScope);
        const scopedRow = r => r && typeof r === 'object' && !Array.isArray(r) && (r.installationId === undefined || r.installationId === v.installationId);
        for (const rows of [v.work, v.documents, v.upcoming, v.office.items, v.office.sources])
            if (rows.length > 1000 || rows.some(r => !scopedRow(r) || r.notes !== undefined && (!Array.isArray(r.notes) || r.notes.length > 1000 || r.notes.some(n => !scopedRow(n)))))
                fail('invalid_control_response', 'A connected business record is outside this office snapshot.', 502);
    }
    if (resource === 'network') {
        if (!v || v.schemaVersion !== 1 || typeof v.installationId !== 'string' || !v.installationId || installationId && v.installationId !== installationId || !Array.isArray(v.devices) || v.devices.length > 100)
            fail('invalid_control_response', 'The assigned system records could not be verified for this office.', 502);
        if (v.topology !== undefined || v.resources !== undefined) {
            const g = v.topology, ids = new Set(v.devices.map(d => d?.deviceId));
            if (ids.size !== v.devices.length || [...ids].some(id => typeof id !== 'string') || g?.schema !== 'portal-network-topology.v1' || !Array.isArray(g.nodes) || g.nodes.length > 240 || !Array.isArray(g.edges) || g.edges.length > 480 || g.coverage?.complete !== false || g.coverage?.nodeLimit !== 240 || g.coverage?.edgeLimit !== 480 || g.coverage?.nodesShown !== g.nodes.length || g.coverage?.edgesShown !== g.edges.length || !Number.isSafeInteger(g.coverage?.nodesInAdmittedView) || g.coverage.nodesInAdmittedView < g.nodes.length || !Number.isSafeInteger(g.coverage?.edgesInAdmittedView) || g.coverage.edgesInAdmittedView < g.edges.length || typeof g.coverage?.truncated !== 'boolean' || typeof g.coverage?.message !== 'string' || !Array.isArray(v.resources) || v.resources.length > 100)
                fail('invalid_control_response', 'The assigned topology could not be verified.', 502);
            const nodes = new Set();
            for (const n of g.nodes) {
                if (!n || typeof n.id !== 'string' || nodes.has(n.id) || !['device', 'agent', 'component'].includes(n.kind) || !ids.has(n.deviceId) || typeof n.label !== 'string' || typeof n.state !== 'string' || !['current', 'stale', 'unknown'].includes(n.freshness))
                    fail('invalid_control_response', 'A topology node is outside this assigned view.', 502);
                nodes.add(n.id);
            }
            const edges = new Set();
            for (const e of g.edges) {
                if (!e || typeof e.id !== 'string' || edges.has(e.id) || !nodes.has(e.from) || !nodes.has(e.to) || !['assigned-to', 'installed-on', 'device-connection'].includes(e.kind) || !['assignment', 'observed-check', 'configuration'].includes(e.basis) || e.label !== null && typeof e.label !== 'string')
                    fail('invalid_control_response', 'A topology edge is outside this assigned view.', 502);
                edges.add(e.id);
            }
            const resources = new Set(), urls = new Set();
            for (const r of v.resources) {
                let u, decoded;
                try {
                    u = new URL(r.href);
                    decoded = decodeURIComponent(r.href);
                }
                catch {
                    fail('invalid_control_response', 'An assigned service link is invalid.', 502);
                }
                if (!r || typeof r.id !== 'string' || resources.has(r.id) || urls.has(u.href) || !ids.has(r.deviceId) || r.nodeId !== 'device:' + r.deviceId || !nodes.has(r.nodeId) || typeof r.label !== 'string' || typeof r.href !== 'string' || r.href.includes('?') || r.href.includes('#') || /-----BEGIN|\bBearer\s|\b(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{10,}|\b(?:token|password|secret|api[_ -]?key)\s*[:=]/i.test(decoded) || u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
                    fail('invalid_control_response', 'An assigned service link is outside this office.', 502);
                resources.add(r.id);
                urls.add(u.href);
            }
        }
    }
    if (resource === 'settings' && (!v || !Number.isSafeInteger(v.revision) || !v.settings || typeof v.saveScope !== 'string'))
        fail('invalid_control_response', 'The saved settings could not be verified.', 502);
    if (resource === 'board' && (!v || v.schema !== 'business-widget-board.v1' || !Number.isSafeInteger(v.revision) || !Array.isArray(v.widgets) || typeof v.saveScope !== 'string' || installationId && v.installationId !== installationId))
        fail('invalid_control_response', 'The saved board could not be verified for this office.', 502);
    if (resource === 'recovery' && (!v || v.schema !== 'portal-operator-recovery.v1' || !Number.isSafeInteger(v.revision) || typeof v.saveScope !== 'string' || !Array.isArray(v.functions) || installationId && v.installationId !== installationId))
        fail('invalid_control_response', 'The recovery records do not match this office.', 502);
    if (resource === 'connections' && (!v || v.schema !== 'portal-connections.v1' || !Number.isSafeInteger(v.revision) || typeof v.saveScope !== 'string' || !Array.isArray(v.catalog) || !Array.isArray(v.bindings) || installationId && v.installationId !== installationId))
        fail('invalid_control_response', 'The approved connections could not be verified for this office.', 502);
    if (resource === 'predictions' && (!v || v.schema !== 'portable-prediction-history.v1' || typeof v.saveScope !== 'string' || !/^[a-f0-9]{64}$/.test(v.saveScope) || !Number.isSafeInteger(v.eventCursor) || v.eventCursor < 0 || !Array.isArray(v.predictions)))
        fail('invalid_control_response', 'The saved forecast history could not be verified.', 502);
    if (['predictions', 'network'].includes(resource) && (!v || typeof v !== 'object' || installationId && v.installationId !== installationId))
        fail('invalid_control_response', 'The returned records do not match this office.', 502);
    return v;
}
function transform(spec, input, current) {
    if (spec.resource === 'notifications') {
        if (spec.operation !== 'notification-preferences-save' || current.revision !== input.expectedRevision)
            fail('revision_conflict', 'The saved update settings changed. Read them before preparing another change.', 409);
        const preferences = assertNotificationPreferences(input.preferences);
        if (!current.technicalAuthorized && (preferences.technicalMode || preferences.categories.technical))
            fail('control_not_allowed', 'Technical updates belong to the assigned agent or developer view.', 403);
        return { body: { operation: 'preferences-save', expectedRevision: input.expectedRevision, preferences, requestId: input.requestId }, hashIntent: { operation: 'preferences-save', expectedRevision: input.expectedRevision, preferences } };
    }
    if (spec.resource === 'predictions') {
        if (current.eventCursor !== input.expectedSequence)
            fail('sequence_conflict', 'Forecast history changed. Read it before preparing a new original change.', 409);
        const permission = { issue: 'canIssue', outcome: 'canRecordOutcome', helpfulness: 'canRateHelpfulness' }[spec.operation];
        if (current[permission] !== true)
            fail('control_not_allowed', 'This signed-in account cannot perform that forecast action.', 403);
        const predictionId = spec.operation === 'issue' ? input.input.id : input.predictionId, kind = spec.operation === 'issue' ? 'issued' : spec.operation, body = { operation: spec.operation, expectedSequence: input.expectedSequence, requestId: input.requestId, input: clone(input.input), ...spec.operation === 'issue' ? {} : { predictionId } };
        if (new TextEncoder().encode(JSON.stringify(body)).byteLength > 24000)
            fail('invalid_control_input', 'This forecast action is too large.', 413);
        return { body, hashIntent: { kind, predictionId, input: clone(input.input) }, proof: { kind, predictionId, expectedSequence: input.expectedSequence, installationId: current.installationId } };
    }
    const revision = input.expectedRevision;
    if (current.revision !== revision)
        fail('revision_conflict', 'The saved version changed. Read it before preparing a new original change.', 409);
    if (spec.resource === 'calendar-settings') {
        if (current.canEdit !== true)
            fail('control_not_allowed', 'This account cannot change calendar connections.', 403);
        const selection = clone(current.selection);
        if (spec.operation === 'calendar-add') {
            if (!current.catalog.calendars.some(c => c.id === input.calendarId))
                fail('source_not_approved', 'Choose a currently authorized calendar.', 403);
            if (!selection.calendarIds.includes(input.calendarId))
                selection.calendarIds.push(input.calendarId);
        }
        else if (spec.operation === 'calendar-remove')
            selection.calendarIds = selection.calendarIds.filter(id => id !== input.calendarId);
        else if (spec.operation === 'calendar-select')
            selection.calendarIds = clone(input.calendarIds);
        else if (spec.operation === 'meeting-select')
            selection.meetingBindingId = input.meetingBindingId;
        if (selection.calendarIds.length > 6 || new Set(selection.calendarIds).size !== selection.calendarIds.length)
            fail('invalid_control_input', 'Choose up to six different authorized calendars.');
        return { body: { operation: 'save', expectedRevision: revision, selection, requestId: input.requestId }, hashIntent: { operation: 'save', expectedRevision: revision, selection } };
    }
    if (spec.resource === 'meeting-share') {
        if (current.canSend !== true)
            fail('control_not_allowed', 'The governed email sender is not attached for this account.', 403);
        const body = { operation: 'send', expectedRevision: revision, recipient: input.recipient, shareHash: input.shareHash, requestId: input.requestId };
        return { body, hashIntent: { operation: 'send', expectedRevision: revision, recipient: input.recipient, shareHash: input.shareHash } };
    }
    if (spec.resource === 'recovery') {
        if (spec.operation === 'tick')
            return { body: { operation: 'tick', expectedRevision: revision, requestId: input.requestId }, hashIntent: { operation: 'tick', expectedRevision: revision } };
        const fn = current.functions.find(item => item.id === input.functionId);
        if (!fn || (spec.operation === 'check' ? fn.canCheck : fn.canRepair) !== true)
            fail('control_not_allowed', 'This technical function is not assigned to this operator.', 403);
        return { body: { operation: spec.operation, functionId: input.functionId, expectedRevision: revision, requestId: input.requestId }, hashIntent: { operation: spec.operation, functionId: input.functionId, expectedRevision: revision } };
    }
    if (spec.resource === 'connections') {
        if (current.canEdit !== true)
            fail('control_not_allowed', 'This operator cannot change connections.', 403);
        const selection = clone(input.selection);
        if (selection.enabled) {
            const source = current.catalog.find(c => c.id === selection.sourceId);
            if (!source?.canConfigure || !source.cardTypes?.includes(selection.typeId) || !source.options?.some(o => o.id === selection.optionId))
                fail('source_not_approved', 'Choose this office’s approved source and option.', 400);
        }
        return { body: { operation: 'save', expectedRevision: revision, selection, requestId: input.requestId }, hashIntent: { operation: 'save', expectedRevision: revision, selection } };
    }
    if (spec.resource === 'settings') {
        if (current.canEdit !== true)
            fail('control_not_allowed', 'This assigned operator cannot publish settings.', 403);
        if (spec.operation === 'restore')
            return { body: { expectedRevision: revision, restoreRevision: input.restoreRevision, requestId: input.requestId }, hashIntent: { operation: 'restore', expectedRevision: revision, restoreRevision: input.restoreRevision } };
        let value = clone(current.settings);
        if (spec.operation === 'publish')
            value = clone(input.settings);
        else if (spec.operation.startsWith('patch:')) {
            const group = spec.operation.slice(6), patch = input.patch;
            if (group === 'branding' || group === 'office')
                Object.assign(value, patch);
            else {
                const defaults = { content: DEFAULT_CONTENT, appearance: DEFAULT_APPEARANCE, updates: DEFAULT_UPDATES, portfolio: DEFAULT_PORTFOLIO };
                value[group] = { ...defaults[group], ...value[group], ...patch };
            }
        }
        else if (spec.operation.startsWith('replace:'))
            value[spec.operation.slice(8)] = clone(input.value);
        else if (spec.operation === 'menu-patch' || spec.operation === 'menu-order') {
            if (!Array.isArray(value.menu))
                fail('settings_group_unavailable', 'Read or publish a complete approved menu before changing one entry.');
            if (spec.operation === 'menu-patch') {
                const item = value.menu.find(x => x.href === input.href);
                if (!item)
                    fail('menu_entry_not_found', 'That approved menu entry is not saved here.');
                Object.assign(item, input.patch);
            }
            else {
                if (new Set(input.order).size !== MENU_ROUTES.length)
                    fail('invalid_control_input', 'List every approved menu entry once.');
                value.menu = input.order.map(href => value.menu.find(x => x.href === href));
            }
        }
        else if (spec.operation.startsWith('guide-')) {
            value.guide = clone(value.guide ?? DEFAULT_GUIDE);
            const sections = value.guide.sections;
            if (spec.operation.startsWith('guide-block-')) {
                const section = sections.find(item => item.id === input.sectionId);
                if (!section)
                    fail('guide_section_not_found', 'That guide section is not saved here.', 404);
                if (!Array.isArray(section.blocks))
                    fail('guide_blocks_unavailable', 'Publish the section’s styled text before changing one part.');
                if (spec.operation === 'guide-block-add') {
                    if (section.blocks.some(block => block.id === input.value.id))
                        fail('invalid_control_input', 'Use a new name for this guide part.');
                    const index = input.index ?? section.blocks.length;
                    if (index > section.blocks.length)
                        fail('invalid_control_input', 'Choose a position within this guide section.');
                    section.blocks.splice(index, 0, validateGuideBlock(input.value));
                }
                else if (spec.operation === 'guide-block-order') {
                    if (input.order.length !== section.blocks.length || new Set(input.order).size !== section.blocks.length || input.order.some(id => !section.blocks.some(block => block.id === id)))
                        fail('invalid_control_input', 'List every saved guide part once.');
                    section.blocks = input.order.map(id => section.blocks.find(block => block.id === id));
                }
                else {
                    const index = section.blocks.findIndex(block => block.id === input.id);
                    if (index < 0)
                        fail('guide_block_not_found', 'That guide part is not saved here.', 404);
                    if (spec.operation === 'guide-block-remove')
                        section.blocks.splice(index, 1);
                    else
                        section.blocks[index] = validateGuideBlock({ ...section.blocks[index], ...clone(input.patch) });
                }
            }
            else if (spec.operation === 'guide-patch')
                Object.assign(value.guide, input.patch);
            else if (spec.operation === 'guide-add')
                sections.push(clone(input.value));
            else if (spec.operation === 'guide-order') {
                if (input.order.length !== sections.length || new Set(input.order).size !== sections.length || input.order.some(id => !sections.some(section => section.id === id)))
                    fail('invalid_control_input', 'List each saved guide section once.');
                value.guide.sections = input.order.map(id => sections.find(section => section.id === id));
            }
            else {
                const section = sections.find(item => item.id === input.id);
                if (!section)
                    fail('guide_section_not_found', 'That guide section is not saved here.', 404);
                if (spec.operation === 'guide-remove')
                    value.guide.sections = sections.filter(item => item.id !== input.id);
                else
                    Object.assign(section, input.patch);
            }
        }
        else if (spec.operation.startsWith('link-')) {
            if (spec.operation === 'link-add')
                value.links.push(clone(input.value));
            else {
                if (input.index >= value.links.length)
                    fail('service_link_not_found', 'That saved service link is not available.');
                if (spec.operation === 'link-remove')
                    value.links.splice(input.index, 1);
                else
                    value.links[input.index] = { ...value.links[input.index], ...input.patch };
            }
            if (value.links.length > 8)
                fail('invalid_control_input', 'Use no more than eight business service links.');
        }
        if (value.portfolio)
            validatePortfolio(value.portfolio);
        if (value.guide)
            validatePortalGuide(value.guide);
        if (value.appearance)
            validateAppearance(value.appearance);
        if (value.updates)
            validateUpdates(value.updates);
        if (value.content)
            validateContent(value.content);
        if (value.menu)
            validateMenu(value.menu);
        validateSettingsIntent(value);
        assertPortalSettingsPayload({ expectedRevision: revision, settings: value, requestId: input.requestId });
        return { body: { expectedRevision: revision, settings: value, requestId: input.requestId }, hashIntent: { operation: 'publish', expectedRevision: revision, settings: value } };
    }
    if (spec.operation === 'restore')
        return { body: { expectedRevision: revision, restoreRevision: input.restoreRevision, requestId: input.requestId }, hashIntent: { kind: 'restore', expectedRevision: revision, payload: { targetRevision: input.restoreRevision } } };
    if (spec.operation === 'feedback')
        return { body: { expectedRevision: revision, feedback: clone(input.feedback), requestId: input.requestId }, hashIntent: { kind: 'feedback', expectedRevision: revision, payload: input.feedback } };
    if (spec.operation === 'order') {
        const order = validateBoardOrder(input.order);
        if (current.canChooseOrderMode !== true) {
            const ids = current.editableWidgetIds;
            if (current.canEditLayout !== true || current.order?.mode !== 'manual' || order.mode !== 'manual' || !Array.isArray(ids) || !ids.length || order.manualOrder.length !== ids.length || order.manualOrder.some(id => !ids.includes(id)))
                fail('control_not_allowed', 'Arrange only your assigned cards while this board is already in manual order.', 403);
        }
        return { body: { expectedRevision: revision, order, requestId: input.requestId }, hashIntent: { kind: 'order', expectedRevision: revision, payload: order } };
    }
    if (current.canEditLayout !== true)
        fail('control_not_allowed', 'This assigned operator cannot change the card layout.', 403);
    let widgets = current.widgets.map(({ id, typeId, x, y, w, h, config }) => ({ id, typeId, x, y, w, h, config: clone(config) }));
    if (spec.operation === 'layout')
        widgets = clone(input.widgets);
    else if (spec.operation === 'add') {
        if (!current.catalog?.some(c => c.typeId === input.widget.typeId && c.canAdd === true))
            fail('source_not_connected', 'Connect and check this card’s records before adding it.', 400);
        widgets.push(clone(input.widget));
    }
    else {
        const item = widgets.find(w => w.id === input.widgetId);
        if (!item)
            fail('card_not_found', 'That card is not on this board.', 404);
        if (spec.operation === 'remove')
            widgets = widgets.filter(w => w.id !== input.widgetId);
        if (spec.operation === 'configure')
            item.config = { ...item.config, ...input.patch };
        if (spec.operation === 'move')
            Object.assign(item, { x: input.x, y: input.y });
        if (spec.operation === 'resize')
            Object.assign(item, { w: input.w, h: input.h });
    }
    widgets = validateWidgetLayout(widgets);
    return { body: { expectedRevision: revision, widgets, requestId: input.requestId }, hashIntent: { kind: 'layout', expectedRevision: revision, payload: widgets } };
}
/** An honest projection of readable saved cards, not a complete business search.
 * Preserve original source dates, qualifications and reported-agent evidence. */
function insightCards(board) {
    if (typeof board.installationId !== 'string' || !board.installationId || board.widgets.length > 24)
        fail('invalid_control_response', 'The saved insight cards could not be verified for this office.', 502);
    const cards = [];
    for (const widget of board.widgets) {
        if (!widget || typeof widget !== 'object' || Array.isArray(widget))
            fail('invalid_control_response', 'The saved insight cards could not be verified.', 502);
        if (widget.insightGroup === undefined || widget.insightGroup === null)
            continue;
        const group = widget.insightGroup;
        if (typeof widget.id !== 'string' || typeof widget.typeId !== 'string' || !group || !['decisions', 'follow-through', 'agenda', 'money', 'changes', 'review'].includes(group.id) || typeof group.title !== 'string' || !Array.isArray(group.rows) || group.rows.length > 120 || group.rows.some(row => !row || typeof row !== 'object' || typeof row.id !== 'string' || typeof row.title !== 'string' || !row.state || typeof row.state.value !== 'string' || !row.evidence || typeof row.evidence.businessOutcomeVerified !== 'boolean') || group.rows.some(row => row.installationId !== undefined && row.installationId !== board.installationId))
            fail('invalid_control_response', 'The source-qualified insight cards could not be verified for this office.', 502);
        cards.push(clone({ widgetId: widget.id, typeId: widget.typeId, sourceStatus: widget.sourceStatus, sourceVerified: widget.sourceVerified, sourceDate: widget.sourceDate, observedAt: widget.observedAt, verifiedAt: widget.verifiedAt, insightGroup: group, insightOrigins: widget.insightOrigins, agent: widget.agent }));
    }
    return { schema: 'portal-insight-cards.v1', installationId: board.installationId, saveScope: board.saveScope, boardRevision: board.revision, coverage: { complete: false, scope: 'saved-readable-board-cards', message: 'Only source-qualified insight cards on this account’s saved readable board are included. An empty list does not establish that no business matters exist.' }, cards };
}
/** Match the existing office text-normalization behavior. This is a local,
 * bounded read of the scoped snapshot, not document-body or Workspace search. */
const recordSearchText = value => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase().trim();
function searchRecords(view, needle, limit) {
    const matches = [];
    for (const [section, rows] of [['office.items', view.office.items], ['work', view.work], ['documents', view.documents], ['upcoming', view.upcoming]])
        for (const record of rows) {
            if (!record || typeof record !== 'object' || Array.isArray(record))
                continue;
            const text = ['title', 'business', 'summary', 'recordedStatus', 'status', 'due', 'amount', 'modifiedAt', 'observedAt', 'at', 'qualification'].map(key => typeof record[key] === 'string' ? record[key] : '').join(' ');
            if (recordSearchText(text).includes(needle))
                matches.push({ section, record: clone(record) });
        }
    return { schema: 'portal-record-search.v1', installationId: view.installationId, saveScope: view.saveScope, available: view.available, current: view.current, sourceCheckedAt: view.sourceCheckedAt ?? null, sourceCoverage: view.coverage, coverage: { complete: false, scope: 'connected-business-record-snapshot-metadata', message: 'Only metadata in the connected saved business-record snapshot was searched. Original document bodies, reports, messages and other Workspace sources were not searched.' }, matchingRecordsInSnapshot: matches.length, truncated: matches.length > limit, matches: matches.slice(0, limit) };
}
/** request({method,path,body,signal}) is a fixed-origin trusted transport.
 * journal is private durable storage with get/create/set; writes require it.
 */
/** One original prediction receipt proof shared by SDK and legacy UI reconciliation. */
export function confirmPredictionControlReceipt(record, receipt) {
    const fields = (value, keys) => value !== null && typeof value === 'object' && !Array.isArray(value) && keys.every(key => { const descriptor = Object.getOwnPropertyDescriptor(value, key); return descriptor && Object.hasOwn(descriptor, 'value'); });
    const id = value => typeof value === 'string' && /^[-A-Za-z0-9@._+]{1,120}$/.test(value), hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value), sequence = value => Number.isSafeInteger(value) && value >= 0;
    try {
        if (!fields(record, ['input', 'proof', 'intentHash', 'saveScope']) || !fields(record.input, ['requestId']) || !fields(record.proof, ['kind', 'predictionId', 'installationId', 'expectedSequence']) || !fields(receipt, ['schema', 'saveScope', 'installationId', 'requestReceipt', 'appliedSequence', 'eventCursor', 'predictions']) || !fields(receipt.requestReceipt, ['requestId', 'requestHash', 'kind', 'predictionId', 'saveScope', 'installationId', 'previousSequence', 'appliedSequence']))
            return null;
        const r = receipt.requestReceipt, p = record.proof;
        if (receipt.schema !== 'portable-prediction-history.v1' || !Array.isArray(receipt.predictions) || !id(record.input.requestId) || !id(r.requestId) || !id(p.predictionId) || !id(r.predictionId) || !id(p.installationId) || !id(r.installationId) || !id(receipt.installationId) || !hash(record.intentHash) || !hash(r.requestHash) || !hash(record.saveScope) || !hash(r.saveScope) || !hash(receipt.saveScope) || !['issued', 'outcome', 'helpfulness'].includes(p.kind) || !['issued', 'outcome', 'helpfulness'].includes(r.kind) || !sequence(p.expectedSequence) || p.expectedSequence >= Number.MAX_SAFE_INTEGER || !sequence(r.previousSequence) || !sequence(r.appliedSequence) || r.appliedSequence < 1 || !sequence(receipt.appliedSequence) || !sequence(receipt.eventCursor))
            return null;
        if (r.requestId !== record.input.requestId || r.requestHash !== record.intentHash || r.kind !== p.kind || r.predictionId !== p.predictionId || r.saveScope !== record.saveScope || receipt.saveScope !== record.saveScope || r.installationId !== p.installationId || receipt.installationId !== p.installationId || r.previousSequence !== p.expectedSequence || r.appliedSequence !== p.expectedSequence + 1 || receipt.appliedSequence !== r.appliedSequence || receipt.eventCursor < r.appliedSequence)
            return null;
        return { state: 'confirmed', requestId: r.requestId, appliedSequence: r.appliedSequence, currentSequence: receipt.eventCursor, resource: 'predictions', predictionId: r.predictionId, result: receipt };
    }
    catch {
        return null;
    }
}
export class PortalControls {
    constructor({ request, journal = null, installationId = null, technicalScope = false } = {}) {
        this.request = request;
        this.journal = journal;
        this.installationId = installationId;
        this.technicalScope = technicalScope;
        this.read = this.read.bind(this);
        this.original = this.original.bind(this);
        this.confirm = this.confirm.bind(this);
        this.execute = this.execute.bind(this);
        if (typeof this.request !== 'function')
            throw Error('Explicit portal transport required');
        this.extended = new PortalExtendedControls({ request: this.request, journal: this.journal, installationId: this.installationId, hash: portalIntentHash });
        this.catalog = () => portalControlCatalog({ technicalScope: this.technicalScope });
    }
    async read(resource, signal) { const value = readShape(resource, await this.request({ method: 'GET', path: paths[resource], signal }), this.installationId); if (resource === 'notifications' && value.kind !== 'preferences')
        fail('invalid_control_response', 'The notification settings were not returned.', 502); return value; }
    async original(resource, id, signal) { const value = await this.request({ method: 'GET', path: (resource === 'notifications' ? '/api/chat/notifications?operation=request&' : paths[resource] + (paths[resource].includes('?') ? '&' : '?')) + 'requestId=' + encodeURIComponent(id), signal }); if (!value || !Object.hasOwn(value, 'receipt'))
        fail('invalid_control_response', 'The original change could not be checked.', 502); return value.receipt; }
    async confirm(record, receipt) {
        const r = receipt?.requestReceipt;
        if (record.resource === 'meeting-share' && receipt?.delivery !== 'sent')
            return null;
        if (record.resource === 'predictions') {
            return confirmPredictionControlReceipt(record, receipt);
        }
        if (record.resource === 'notifications' && (receipt?.kind !== 'preferences' || r?.kind !== 'preferences-save'))
            return null;
        if (!r || r.requestId !== record.input.requestId || r.requestHash !== record.intentHash || r.appliedRevision !== record.input.expectedRevision + 1 || receipt.saveScope !== record.saveScope)
            return null;
        return { state: 'confirmed', requestId: r.requestId, appliedRevision: r.appliedRevision, currentRevision: receipt.revision, resource: record.resource, result: receipt };
    }
    async execute(command, input = {}, options = {}) {
        const spec = validatePortalControlInput(command, input, { technicalScope: this.technicalScope }), signal = options.signal;
        if (spec.resource === 'extended')
            return this.extended.execute(command, input, signal);
        if (spec.resource === 'notifications') {
            const operation = spec.operation.slice('notification-'.length), base = '/api/chat/notifications';
            if (['list', 'read', 'preferences', 'request', 'publication'].includes(operation)) {
                if (operation === 'preferences')
                    return { state: 'read', resource: 'notifications', result: await this.read('notifications', signal) };
                if (operation === 'request') {
                    const receipt = await this.original('notifications', input.requestId, signal);
                    if (receipt !== null) {
                        readShape('notifications', receipt, this.installationId);
                        if (receipt.requestReceipt?.requestId !== input.requestId)
                            fail('invalid_control_response', 'The original update action does not match this reference.', 502);
                    }
                    return { state: 'original-check', resource: 'notifications', requestId: input.requestId, receipt };
                }
                const query = { operation, ...input, ...operation === 'list' ? { audience: command === 'notifications.technical.read' ? 'technical' : 'business' } : {} };
                const value = await this.request({ method: 'GET', path: base + '?' + new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])), signal });
                if (operation === 'publication') {
                    if (!value || !Object.hasOwn(value, 'receipt'))
                        fail('invalid_control_response', 'The original update publication could not be checked.', 502);
                    const receipt = value.receipt;
                    if (receipt !== null) {
                        readShape('notifications', receipt, this.installationId);
                        if (receipt.kind !== 'published' || receipt.requestReceipt?.kind !== 'publish' || receipt.requestReceipt?.requestId !== input.eventId)
                            fail('invalid_control_response', 'The original update publication does not match this reference.', 502);
                    }
                    return { state: 'original-check', resource: 'notifications', eventId: input.eventId, receipt };
                }
                const result = readShape('notifications', value, this.installationId);
                if (operation === 'list' && (result.kind !== 'events' || result.events.some(e => e.audience !== query.audience)) || operation === 'read' && (result.kind !== 'not-found' && result.event?.id !== input.id))
                    fail('invalid_control_response', 'The updates do not match the requested view.', 502);
                return { state: 'read', resource: 'notifications', result };
            }
            if (['acknowledge', 'publish'].includes(operation)) {
                if (!this.journal || !['get', 'create', 'set', 'list'].every(k => typeof this.journal[k] === 'function'))
                    fail('private_intent_store_required', 'A private original-intent journal is required before changing updates.', 503);
                const current = await this.read('notifications', signal), id = operation === 'publish' ? input.event.eventId : input.requestId, key = await portalIntentHash({ resource: 'notifications-' + operation, saveScope: current.saveScope, requestId: id }), inputHash = await portalIntentHash({ command, input }), intentHash = await portalIntentHash(operation === 'publish' ? assertNotificationPublication(input.event) : { operation: 'acknowledge', id: input.id });
                const receiptRead = async () => { const query = operation === 'publish' ? { operation: 'publication', eventId: id } : { operation: 'request', requestId: id }; const value = await this.request({ method: 'GET', path: base + '?' + new URLSearchParams(query), signal }); if (!value || !Object.hasOwn(value, 'receipt'))
                    fail('invalid_control_response', 'The original update action could not be checked.', 502); return value.receipt; };
                const confirmAction = receipt => { if (!receipt)
                    return null; readShape('notifications', receipt, this.installationId); const proof = receipt.requestReceipt; if (receipt.saveScope !== current.saveScope || proof?.requestId !== id || proof?.requestHash !== intentHash || proof?.kind !== operation || operation === 'acknowledge' && (receipt.kind !== 'acknowledged' || receipt.event?.id !== input.id || !receipt.event.acknowledgedAt) || operation === 'publish' && (receipt.kind !== 'published' || !Number.isSafeInteger(receipt.sequence) || receipt.sequence < 1))
                    return null; return { state: 'confirmed', resource: 'notifications', requestId: id, result: receipt }; };
                let recorded = await this.journal.get(key);
                if (recorded && recorded.inputHash !== inputHash)
                    fail('original_intent_conflict', 'This reference already belongs to a different update action.', 409);
                if (recorded) {
                    try {
                        const result = confirmAction(await receiptRead());
                        if (result) {
                            await this.journal.set(key, { ...recorded, state: 'confirmed' });
                            return result;
                        }
                    }
                    catch { }
                    return { state: 'uncertain', resource: 'notifications', requestId: id, message: 'The original update action is being checked. It was not sent again.' };
                }
                const pending = await this.journal.list({ resource: 'notifications-' + operation, saveScope: current.saveScope });
                if (!Array.isArray(pending) || pending.length > 200)
                    fail('intent_journal_unavailable', 'The original update actions need checking.', 503);
                if (pending.some(p => p.record.state !== 'confirmed'))
                    return { state: 'uncertain', resource: 'notifications', message: 'An earlier original update action needs checking. No new action was sent.' };
                const previous = await receiptRead();
                if (previous)
                    return { state: 'original-exists', resource: 'notifications', requestId: id, receipt: previous };
                recorded = { schema: 'portal-control-intent.v1', resource: 'notifications-' + operation, saveScope: current.saveScope, input: clone(input), inputHash, intentHash, state: 'prepared' };
                if (!await this.journal.create(key, recorded))
                    return { state: 'uncertain', resource: 'notifications', requestId: id };
                await this.journal.set(key, { ...recorded, state: 'dispatched' });
                try {
                    await this.request({ method: 'POST', path: base, body: { operation, ...input }, signal });
                }
                catch { /* Exact original read reconciles possible effects; never replay. */ }
                try {
                    const result = confirmAction(await receiptRead());
                    if (result) {
                        await this.journal.set(key, { ...recorded, state: 'confirmed' });
                        return result;
                    }
                }
                catch { }
                await this.journal.set(key, { ...recorded, state: 'uncertain' });
                return { state: 'uncertain', resource: 'notifications', requestId: id, message: 'The original update action could not be confirmed. It was not retried.' };
            }
        }
        if (spec.operation === 'share-prepare') {
            const result = assertMeetingShare(await this.request({ method: 'POST', path: paths['meeting-share'], body: { operation: 'prepare', recipient: input.recipient }, signal }), this.installationId);
            return { state: 'prepared', resource: 'meeting-share', result };
        }
        if (spec.resource === 'evidence') {
            const operation = spec.operation.slice('evidence-'.length);
            const result = assertEvidenceRead(await this.request({ method: 'GET', path: paths.evidence + '?' + new URLSearchParams({ operation, ...Object.fromEntries(Object.entries(input).map(([k, v]) => [k, String(v)])) }), signal }), operation, input, this.installationId);
            return { state: 'read', resource: 'evidence', result };
        }
        if (spec.operation === 'search') {
            const needle = recordSearchText(input.query);
            if (!needle)
                fail('invalid_control_input', 'Enter a subject, title, amount or saved record detail to search.');
            return { state: 'read', resource: 'records', result: searchRecords(await this.read('records', signal), needle, input.limit ?? 25) };
        }
        if (spec.operation === 'report') {
            const result = readShape('report', await this.request({ method: 'GET', path: paths.reports + '/' + input.id, signal }), this.installationId);
            if (result.id !== input.id)
                fail('invalid_control_response', 'The returned report does not match the requested saved report.', 502);
            const digest = [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(result.text)))].map(byte => byte.toString(16).padStart(2, '0')).join('');
            if (digest !== result.bodySha256)
                fail('invalid_control_response', 'The returned report body does not match its declared fingerprint.', 502);
            return { state: 'read', resource: 'reports', result };
        }
        if (spec.resource === 'workforce') {
            const operation = spec.operation.slice('workforce-'.length);
            if (operation === 'diagnostics') {
                const result = assertWorkforceResult(await this.request({ method: 'GET', path: '/api/chat/workforce?' + new URLSearchParams({ operation: 'diagnostics', ...input }), signal }), this.installationId);
                if (result.diagnostics.coverage.requestId !== (input.requestId ?? null) || input.originActor !== undefined && result.diagnostics.coverage.originActor !== input.originActor)
                    fail('invalid_control_response', 'The diagnostics do not match the original selected worker.', 502);
                return { state: 'read', resource: 'workforce', result };
            }
            if (operation === 'resources') {
                const result = assertWorkforceResult(await this.request({ method: 'GET', path: '/api/chat/workforce?operation=resources', signal }), this.installationId);
                return { state: 'read', resource: 'workforce', result };
            }
            const current = assertWorkforceResult(await this.request({ method: 'GET', path: '/api/chat/workforce?operation=catalog', signal }), this.installationId);
            if (operation === 'catalog')
                return { state: 'read', resource: 'workforce', result: current };
            let result;
            if (operation === 'assignment')
                result = await this.request({ method: 'GET', path: '/api/chat/workforce?' + new URLSearchParams({ operation, requestId: input.requestId, ...input.originActor ? { originActor: input.originActor } : {} }), signal });
            else
                result = await this.request({ method: 'POST', path: '/api/chat/workforce', body: { operation, ...input }, signal });
            assertWorkforceResult(result, this.installationId);
            if (result.kind === 'assignment' && (result.assignment.requestId !== input.requestId || input.originActor && result.assignment.originActor !== input.originActor || operation === 'assign' && (result.assignment.templateId !== input.templateId || result.assignment.task !== input.task || (result.assignment.contextId ?? null) !== (input.contextId ?? null) || !workforceAssignmentEqual(result.assignment.details, input.assignment))))
                fail('invalid_control_response', 'The returned worker does not match the original assignment.', 502);
            if (result.saveScope !== current.saveScope)
                fail('control_scope_mismatch', 'The signed-in office changed. Check the original assignment.', 409);
            if (result.kind === 'admission-denied' && result.requestId !== input.requestId)
                fail('invalid_control_response', 'The capacity result does not match the original assignment.', 502);
            return { state: result.kind === 'admission-denied' ? 'not-started' : result.kind === 'not-found' ? 'not-found' : operation === 'assignment' ? 'read' : operation === 'steer' ? (result.assignment?.controlReceipt?.state ?? 'uncertain') : result.assignment?.state ?? 'uncertain', resource: 'workforce', result };
        }
        if (spec.operation === 'portfolio-read') {
            const records = await this.read('records', signal);
            return { state: 'read', resource: 'business-portfolio', result: { ...buildAgentBusinessProjection({ installationId: records.installationId, actorScope: records.saveScope }), activity: records.activity ?? unavailableWorkerActivity(records.installationId, records.saveScope), evidence: records.evidence ?? emptyBusinessEvidence(records.installationId, records.saveScope), records } };
        }
        if (spec.operation === 'outlook-evidence')
            return { state: 'read', resource: 'outlook-evidence', result: buildBusinessOutlookEvidence(await this.read('records', signal), { horizonDays: input.horizonDays ?? 30 }) };
        if (spec.operation === 'insights')
            return { state: 'read', resource: 'insights', result: insightCards(await this.read('board', signal)) };
        if (spec.operation === 'read')
            return { state: 'read', resource: spec.resource, result: await this.read(spec.resource, signal) };
        if (spec.operation === 'request') {
            const current = spec.resource === 'predictions' ? await this.read('predictions', signal) : null, receipt = await this.original(spec.resource, input.requestId, signal);
            if (current && receipt !== null) {
                readShape('predictions', receipt, this.installationId);
                const r = receipt.requestReceipt;
                if (!r || r.requestId !== input.requestId || r.saveScope !== current.saveScope || receipt.saveScope !== current.saveScope || r.installationId !== current.installationId || receipt.installationId !== current.installationId || !['issued', 'outcome', 'helpfulness'].includes(r.kind) || typeof r.predictionId !== 'string' || typeof r.requestHash !== 'string' || !/^[a-f0-9]{64}$/.test(r.requestHash) || !Number.isSafeInteger(r.appliedSequence) || r.appliedSequence < 1 || r.appliedSequence !== receipt.appliedSequence || r.appliedSequence > receipt.eventCursor || r.previousSequence !== r.appliedSequence - 1)
                    fail('invalid_control_response', 'The original forecast receipt does not match this signed-in office.', 502);
            }
            return { state: 'original-check', resource: spec.resource, requestId: input.requestId, receipt };
        }
        if (spec.resource === 'connections' && ['refresh-cash','refresh-cash-receipt'].includes(spec.operation)) {
            const current = await this.read('connections', signal);
            if (!this.installationId || !current.canRefreshCash || !current.bindings.some(b => b.typeId === 'cash-position' && b.enabled && b.sourceId === input.sourceId && b.optionId === input.optionId))
                fail('bank_connection_unavailable', 'Use the selected bank connection in the assigned office.', 403);
            const response = await this.request({ method:'POST', path:paths.connections, body:{operation:spec.operation,sourceId:input.sourceId,optionId:input.optionId,requestId:input.requestId},signal });
            const receipt = response?.refresh;
            if (response?.installationId !== this.installationId || receipt?.requestId !== input.requestId || !Array.isArray(receipt.results) || !receipt.results.length || receipt.results.length>8 || receipt.results.some(r=>!['novo','crimson'].includes(r?.provider)||typeof r.state!=='string'||!/^[a-z_]{1,32}$/.test(r.state)))
                fail('invalid_control_response', 'The bank refresh was not confirmed.', 502);
            const results = receipt.results.map(({provider,state,observedAt}) => {
                if (state !== 'fresh') return {provider,state,observedAt:null};
                if (typeof observedAt !== 'string' || !Number.isFinite(Date.parse(observedAt)) || new Date(observedAt).toISOString() !== observedAt)
                    fail('invalid_control_response', 'The bank read time was not confirmed.', 502);
                return {provider,state,observedAt};
            });
            return {state:'checked',resource:'connections',requestId:input.requestId,results};
        }
        if (spec.resource === 'connections' && spec.operation === 'check') {
            const current = await this.read('connections', signal), source = current.catalog.find(c => c.id === input.sourceId);
            if (!source?.options?.some(o => o.id === input.optionId))
                fail('source_not_approved', 'Choose one approved source option.', 400);
            return { state: 'checked', resource: 'connections', result: readShape('connections', await this.request({ method: 'POST', path: paths.connections, body: { operation: 'check', sourceId: input.sourceId, optionId: input.optionId }, signal }), this.installationId) };
        }
        if (!this.journal || !['get', 'create', 'set', 'list'].every(k => typeof this.journal[k] === 'function'))
            fail('private_intent_store_required', 'A private original-intent journal is required before publishing.', 503);
        const current = await this.read(spec.resource, signal), key = await portalIntentHash({ resource: spec.resource, saveScope: current.saveScope, requestId: input.requestId });
        const inputHash = await portalIntentHash({ command, input });
        let record = await this.journal.get(key);
        if (record) {
            if (record.inputHash !== inputHash)
                fail('original_intent_conflict', 'This original request reference already belongs to different changes.', 409);
            let receipt;
            try {
                receipt = await this.original(spec.resource, input.requestId, signal);
            }
            catch {
                return { state: 'uncertain', requestId: input.requestId, resource: spec.resource, message: 'The original result still needs checking. No change was resent.' };
            }
            const confirmed = await this.confirm(record, receipt);
            if (confirmed) {
                await this.journal.set(key, { ...record, state: 'confirmed', appliedRevision: confirmed.appliedRevision, ...confirmed.appliedSequence !== undefined ? { appliedSequence: confirmed.appliedSequence } : {} });
                return confirmed;
            }
            if (record.state === 'rejected')
                return { state: 'rejected', requestId: input.requestId, resource: spec.resource, responseError: record.responseError, message: 'This original change was rejected. It was not resent.' };
            return { state: record.state === 'prepared' ? 'not-submitted' : 'uncertain', requestId: input.requestId, resource: spec.resource, message: 'The recorded original result is not confirmed. Its exact intent is retained; no change was resent.' };
        }
        // A new reference is not a recovery strategy for an uncertain earlier write.
        const pending = await this.journal.list({ resource: spec.resource, saveScope: current.saveScope });
        if (!Array.isArray(pending) || pending.length > 200)
            fail('intent_journal_unavailable', 'The original-intent journal needs checking before another change.', 503);
        for (const item of pending.filter(p => ['prepared', 'dispatched', 'uncertain'].includes(p.record.state))) {
            let settled = null;
            try {
                settled = await this.confirm(item.record, await this.original(spec.resource, item.record.input.requestId, signal));
            }
            catch { }
            if (settled)
                await this.journal.set(item.key, { ...item.record, state: 'confirmed', appliedRevision: settled.appliedRevision, ...settled.appliedSequence !== undefined ? { appliedSequence: settled.appliedSequence } : {} });
            else
                return { state: 'uncertain', resource: spec.resource, requestId: item.record.input.requestId, blockedNewRequestId: input.requestId, message: 'An earlier original change still needs checking. A new request reference was not sent.' };
        }
        // A pre-existing server reference without our private intent cannot establish
        // that this proposed change is the same. Never apply/relabel it as ours.
        const previous = await this.original(spec.resource, input.requestId, signal);
        if (previous)
            return { state: 'original-exists', requestId: input.requestId, resource: spec.resource, receipt: previous, message: 'An original result already exists. No new intent was sent.' };
        const intent = transform(spec, input, current);
        record = { schema: 'portal-control-intent.v1', command, resource: spec.resource, input: clone(input), inputHash, saveScope: current.saveScope, body: intent.body, intentHash: await portalIntentHash(intent.hashIntent), ...intent.proof ? { proof: intent.proof } : {}, state: 'prepared' };
        if (!await this.journal.create(key, record))
            return { state: 'uncertain', requestId: input.requestId, resource: spec.resource, message: 'Another worker owns this original change. Check its recorded result; no change was sent.' };
        await this.journal.set(key, { ...record, state: 'dispatched' });
        record = { ...record, state: 'dispatched' };
        let responseError = null;
        try {
            await this.request({ method: 'POST', path: paths[spec.resource], body: record.body, signal });
        }
        catch (e) {
            responseError = { status: e.status ?? null, code: e.code ?? 'transport_unconfirmed' };
        }
        try {
            const receipt = await this.original(spec.resource, input.requestId, signal), confirmed = await this.confirm(record, receipt);
            if (confirmed) {
                await this.journal.set(key, { ...record, state: 'confirmed', appliedRevision: confirmed.appliedRevision, ...confirmed.appliedSequence !== undefined ? { appliedSequence: confirmed.appliedSequence } : {} });
                return confirmed;
            }
            if (responseError?.code === 'portal_request_rejected' && ([400, 401, 403, 404, 405, 409, 413, 415, 422].includes(responseError.status) || spec.resource === 'recovery' && responseError.status === 429) && (!receipt || receipt.requestReceipt && receipt.requestReceipt.requestHash !== record.intentHash)) {
                await this.journal.set(key, { ...record, state: 'rejected', responseError });
                return { state: 'rejected', requestId: input.requestId, resource: spec.resource, responseError, message: 'The portal rejected this change and no matching original effect was found. Read the current saved version before preparing a new change.' };
            }
        }
        catch { /* The original effect may already exist; retain it, never retry here. */ }
        await this.journal.set(key, { ...record, state: 'uncertain' });
        return { state: 'uncertain', requestId: input.requestId, resource: spec.resource, responseError, message: 'The original change could not be independently confirmed. Its exact intent is saved; it was not retried.' };
    }
}
export function createPortalControls({ request, journal = null, installationId = null, technicalScope = false } = {}) {
    return new PortalControls(arguments[0]);
}
/** Same-origin browser adapter; identity remains in the existing signed session. */
export function createBrowserPortalControls({ origin = globalThis.location?.origin, installationId = null, actorScope = null, technicalScope = false, fetchImpl = globalThis.fetch, storage = globalThis.sessionStorage } = {}) {
    const url = new URL(origin);
    if (url.origin !== origin || url.username || url.password || !['https:', 'http:'].includes(url.protocol))
        throw Error('Explicit same-origin portal required');
    if (actorScope !== null && (typeof actorScope !== 'string' || !/^[a-f0-9]{64}$/.test(actorScope)))
        throw Error('Explicit canonical actor identity required');
    const prefix = 'portal-control-v1:';
    const journal = storage ? { async get(key) { const raw = storage.getItem(prefix + key); return raw ? JSON.parse(raw) : null; }, async create(key, value) { if (storage.getItem(prefix + key) !== null)
            return false; storage.setItem(prefix + key, JSON.stringify(value)); return true; }, async set(key, value) { const compact = value.state === 'confirmed' ? { ...value, input: { requestId: value.input.requestId, expectedRevision: value.input.expectedRevision, ...value.input.expectedSequence !== undefined ? { expectedSequence: value.input.expectedSequence } : {} }, body: undefined } : value; storage.setItem(prefix + key, JSON.stringify(compact)); }, async list({ resource, saveScope }) { const result = []; for (let n = 0; n < storage.length; n++) {
            const key = storage.key(n);
            if (!key?.startsWith(prefix))
                continue;
            const record = JSON.parse(storage.getItem(key));
            if (record.state !== 'confirmed' && record.resource === resource && record.saveScope === saveScope)
                result.push({ key: key.slice(prefix.length), record });
            if (result.length > 200)
                break;
        } return result; } } : null;
    return createPortalControls({ installationId, technicalScope, journal, request: async ({ method, path, body, signal }) => {
            const target = new URL(path, origin);
            if (target.origin !== origin || !(extendedPathAllowed(target.pathname) || Object.values(paths).some(p => target.pathname === new URL(p, origin).pathname) || /^\/api\/chat\/reports\/[a-f0-9]{32}$/.test(target.pathname)))
                throw Error('Portal endpoint refused');
            const response = await fetchImpl(target.href, { method, credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal, headers: { ...actorScope ? { 'x-portal-expected-actor-scope': actorScope } : {}, ...body ? { 'content-type': 'application/json' } : {} }, ...body ? { body: JSON.stringify(body) } : {} });
            let result;
            try {
                result = await response.json();
            }
            catch {
                fail('invalid_control_response', 'The portal did not return a verifiable data result.', 502);
            }
            if (!response.ok && response.status === 409 && result?.code === 'actor_scope_mismatch')
                fail('control_scope_mismatch', 'The signed-in actor changed. The operation was not forwarded.', 409);
            if (!response.ok)
                fail('portal_request_rejected', 'The portal refused this operation. Check its original result before another change.', response.status);
            if (actorScope && method === 'GET') {
                const p = target.pathname;
                if (['/api/chat/workforce', '/api/chat/calendar', '/api/chat/evidence', '/api/chat/business', '/api/chat/reports', '/api/chat/notifications'].includes(p) || /^\/api\/chat\/reports\/[a-f0-9]{32}$/.test(p)) {
                    const view = p === '/api/chat/notifications' && Object.hasOwn(result, 'receipt') ? result.receipt : result;
                    if (view?.saveScope !== actorScope)
                        fail('control_scope_mismatch', 'The returned read does not match the signed-in actor.', 409);
                }
                if (p === '/api/chat/widget-board') {
                    const view = Object.hasOwn(result, 'receipt') ? result.receipt : result;
                    if (view && (view.actorScope !== actorScope || view.saveScope !== actorScope.slice(0, 24)))
                        fail('control_scope_mismatch', 'The returned board does not match the signed-in actor.', 409);
                }
            }
            return result;
        } });
}
