/**
 * Stateless read projection; not a registry, grant issuer, work ledger or verifier.
 * Only authenticated source-owner adapters may supply bindings/snapshots. These
 * are proposed adapter fields, not claims about installed native Focusa schemas.
 * Never accept them as browser/CLI inputs, or trust worker-supplied proof flags.
 */
const token = v => typeof v === 'string' && /^[-A-Za-z0-9_.:@/]{1,180}$/.test(v) && !v.includes('..');
const text = (v, n = 500) => typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, n) : '';
const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = v => Array.isArray(v) && v.length <= 500 && v.every(token) && new Set(v).size === v.length;
const refs = v => strings(v) && v.length > 0;
const scope = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const date = v => typeof v === 'string' && Number.isFinite(Date.parse(v));
const states = new Set(['current', 'partial', 'stale', 'unavailable']);
const groups = ['leverage', 'decisions', 'hindsight', 'matters'];
const failure = (code, status = 502) => Object.assign(Error(code), {code, status});
export const BUSINESS_PROJECTION_SCHEMA = 'agent-business-projection.v1';
export const BUSINESS_CLASSIFIER_FIELDS = Object.freeze([
 'businessId', 'workType', 'subjectRole', 'agentId', 'teamId', 'status',
 'executionStatus', 'priority', 'priorityRef', 'nextAction', 'canonicalRef',
 'sourceRef', 'observedAt', 'originalRequestRef', 'runRef', 'evidenceRefs', 'verification'
]);
function rootSnapshot(value, installationId, actorScope) {
 if (!object(value) || value.installationId !== installationId || value.saveScope !== actorScope || !states.has(value.state)) throw failure('business_projection_scope_mismatch');
 if (value.state !== 'unavailable' && !date(value.checkedAt)) throw failure('business_projection_check_date_required');
}
function base(installationId, actorScope) {
 return {schema: BUSINESS_PROJECTION_SCHEMA, installationId, saveScope: actorScope,
  state: 'unavailable', checkedAt: null, businesses: [], agents: [], teams: [],
  sections: Object.fromEntries(groups.map(k => [k, {state: 'unavailable', coverage: 'unknown', checkedAt: null, items: [], observedCount: null}])),
  gaps: ['verified_business_assignment_bindings_missing'], classifiers: [...BUSINESS_CLASSIFIER_FIELDS]};
}
function qualifiedOutcome(row) {
 // The trusted owner has already resolved source proof under the referenced policy.
 return row.businessCompletion === true && row.verification?.provenance === 'independent-source-readback'
  && row.verification.state === 'verified' && token(row.verification.resultRef)
  && token(row.verification.policyRef) && refs(row.verification.evidenceRefs)
  && row.verification.resultRef !== row.runRef;
}
function qualifiedDecision(row) {
 return row.decisionType === 'agent-business-choice' && token(row.authorityRef)
  && row.authorityValidation === 'verified-at-decision' && token(row.decisionRef)
  && date(row.decidedAt) && text(row.choice) && text(row.rationale)
  && refs(row.evidenceRefs) && ['selected', 'executed', 'superseded'].includes(row.decisionState)
  && ['not-started', 'pending', 'confirmed', 'uncertain', 'failed', 'not-required'].includes(row.effectState)
  && (row.effectState !== 'confirmed' || token(row.effectRef));
}
function projectLesson(row, eligibleBusiness, gaps) {
 if (!token(row.lessonRef)) return null;
 const lesson = row.lesson;
 if (!object(lesson) || !['candidate', 'evaluated', 'approved', 'applied', 'expired', 'revoked'].includes(lesson.state)
  || !date(lesson.reviewAt) || !refs(lesson.evidenceRefs) || !object(lesson.applicability)
  || !refs(lesson.applicability.businessIds) || !lesson.applicability.businessIds.includes(row.businessId)
  || !strings(lesson.applicability.workTypes) || !strings(lesson.applicability.includes) || !strings(lesson.applicability.excludes)
  || lesson.state === 'applied' && (!token(lesson.applicationRef) || !date(lesson.appliedAt) || !object(lesson.applicationScope) || lesson.applicationScope.businessId !== row.businessId || lesson.applicationScope.workType !== row.workType || lesson.applicationScope.canonicalRef !== row.canonicalRef || lesson.applicability.workTypes.length > 0 && !lesson.applicability.workTypes.includes(row.workType))) {
  gaps.push('lesson_lifecycle_not_qualified'); return {state: 'unqualified'};
 }
 return {state: lesson.state, reviewAt: lesson.reviewAt, evidenceRefs: [...lesson.evidenceRefs],
  applicability: {businessIds: lesson.applicability.businessIds.filter(eligibleBusiness), workTypes: [...lesson.applicability.workTypes], includes: [...lesson.applicability.includes], excludes: [...lesson.applicability.excludes]},
  ...(lesson.state === 'applied' ? {applicationRef: lesson.applicationRef, appliedAt: lesson.appliedAt, applicationScope: {businessId: row.businessId, workType: row.workType, canonicalRef: row.canonicalRef}} : {})};
}
/** query alone is caller-controlled. Input source responses must be server-bound. */
export function buildAgentBusinessProjection({installationId, actorScope, bindings = null, snapshots = {}, query = {}} = {}) {
 if (!token(installationId) || !scope(actorScope)) throw failure('business_projection_identity_required', 403);
 if (!object(query) || Object.keys(query).some(k => !['businessId', 'section', 'agentId', 'teamId', 'status', 'workType'].includes(k))
  || Object.entries(query).some(([k, v]) => typeof v !== 'string' || !v.trim() || v.length > 180 || k === 'section' && !groups.includes(v))) throw failure('invalid_business_projection_query', 400);
 const result = base(installationId, actorScope);
 if (bindings === null) return result;
 rootSnapshot(bindings, installationId, actorScope);
 // Stale display data is never permission to retain revoked/unknown grants.
 if (bindings.state === 'unavailable' || bindings.authorizationState !== 'current') return result;
 if (bindings.schema !== 'agent-business-bindings.v1' || !Array.isArray(bindings.businesses) || !Array.isArray(bindings.agents)
  || !Array.isArray(bindings.teams) || bindings.businesses.length > 100 || bindings.agents.length > 500 || bindings.teams.length > 100) throw failure('invalid_business_bindings');
 const businesses = new Map(), agents = new Map(), teams = new Map(), acceptedBusinessIds = new Set();
 for (const row of bindings.businesses) {
  if (!object(row)) throw failure('invalid_business_binding');
  if (row.verification !== 'accepted' || row.portfolioMember !== true) continue;
  if (!token(row.id) || !text(row.name) || !token(row.identityRef) || !refs(row.sourceRefs)
   || !Array.isArray(row.actorScopes) || !row.actorScopes.every(scope)
   || !['owned', 'managed', 'client', 'affiliated', 'unknown'].includes(row.relationship)
   || !['connected', 'partial', 'unavailable'].includes(row.connectionState) || acceptedBusinessIds.has(row.id)) throw failure('invalid_accepted_business_binding');
  acceptedBusinessIds.add(row.id);
  if (!row.actorScopes.includes(actorScope) || row.connectionState === 'unavailable') continue;
  businesses.set(row.id, {id: row.id, name: text(row.name, 120), relationship: row.relationship,
   connectionState: row.connectionState, identityRef: row.identityRef, sourceRefs: [...row.sourceRefs]});
 }
 if (query.businessId && !businesses.has(query.businessId)) throw failure('business_not_available_for_actor', 403);
 // A confirmed team assigned only to actor-hidden businesses is outside this
 // projection, not a broken visible-business assignment. Unknown team refs still fail.
 const hiddenTeamIds = new Set(bindings.teams.filter(row => object(row) && row.assignmentState === 'accepted' && token(row.id) && refs(row.businessIds) && row.businessIds.every(id => acceptedBusinessIds.has(id)) && !row.businessIds.some(id => businesses.has(id))).map(row => row.id));
 for (const row of bindings.agents) {
  if (!object(row)) throw failure('invalid_agent_binding');
  if (!['agent', 'sub-agent'].includes(row.kind) || row.assignmentState !== 'accepted') continue;
  if (!token(row.id) || !text(row.name) || !token(row.assignmentRef) || !token(row.sourceRef)
   || !refs(row.businessIds) || !strings(row.teamIds) || row.parentId !== null && !token(row.parentId)
   || row.kind === 'sub-agent' && row.parentId === null
   || !['configured', 'idle', 'running', 'unknown'].includes(row.runtimeState) || agents.has(row.id)) throw failure('invalid_agent_binding');
  if (!row.businessIds.every(id => acceptedBusinessIds.has(id))) throw failure('unknown_assignment_business_binding');
  const businessIds = row.businessIds.filter(id => businesses.has(id));
  if (!businessIds.length) continue;
  agents.set(row.id, {id: row.id, name: text(row.name, 120), kind: row.kind, parentId: row.parentId,
   businessIds, teamIds: row.teamIds.filter(id => !hiddenTeamIds.has(id)), assignmentRef: row.assignmentRef, sourceRef: row.sourceRef, runtimeState: row.runtimeState});
 }
 for (const row of bindings.teams) {
  if (!object(row)) throw failure('invalid_team_binding');
  if (row.assignmentState !== 'accepted') continue;
  if (!token(row.id) || !text(row.name) || !token(row.assignmentRef) || !token(row.sourceRef)
   || !refs(row.businessIds) || !refs(row.memberIds) || teams.has(row.id)) throw failure('invalid_team_binding');
  if (!row.businessIds.every(id => acceptedBusinessIds.has(id))) throw failure('unknown_assignment_business_binding');
  const businessIds = row.businessIds.filter(id => businesses.has(id));
  if (!businessIds.length) continue;
  if (!row.memberIds.every(id => agents.has(id) && businessIds.every(b => agents.get(id).businessIds.includes(b)))) throw failure('unresolved_team_membership');
  teams.set(row.id, {id: row.id, name: text(row.name, 120), businessIds, memberIds: [...row.memberIds], assignmentRef: row.assignmentRef, sourceRef: row.sourceRef});
 }
 for (const a of agents.values()) {
  if (a.parentId && (!agents.has(a.parentId) || !a.businessIds.every(id => agents.get(a.parentId).businessIds.includes(id)))
   || a.teamIds.some(id => !teams.has(id) || !teams.get(id).memberIds.includes(a.id))
   || [...teams.values()].some(t => t.memberIds.includes(a.id) && !a.teamIds.includes(t.id))) throw failure('unresolved_agent_hierarchy');
  const seen = new Set([a.id]); let parent = a.parentId;
  while (parent) {if (seen.has(parent)) throw failure('cyclic_agent_hierarchy'); seen.add(parent); parent = agents.get(parent)?.parentId ?? null;}
 }
 if (query.agentId && !agents.has(query.agentId) || query.teamId && !teams.has(query.teamId)) throw failure('worker_not_available_for_actor', 403);
 const eligibleBusiness = id => businesses.has(id) && (!query.businessId || query.businessId === id);
 const rosterAgents = [...agents.values()].filter(a => a.businessIds.some(eligibleBusiness)
  && (!query.agentId || query.agentId === a.id) && (!query.teamId || a.teamIds.includes(query.teamId)));
 const agentIds = new Set(rosterAgents.map(a => a.id));
 const rosterTeams = [...teams.values()].filter(t => t.businessIds.some(eligibleBusiness)
  && (!query.teamId || query.teamId === t.id) && (!query.agentId || t.memberIds.includes(query.agentId)));
 const teamIds = new Set(rosterTeams.map(t => t.id));
 result.state = bindings.state; result.checkedAt = bindings.checkedAt; result.gaps = [];
 result.businesses = [...businesses.values()].filter(b => eligibleBusiness(b.id));
 result.agents = rosterAgents.map(a => ({...a, businessIds: a.businessIds.filter(eligibleBusiness), teamIds: a.teamIds.filter(id => teamIds.has(id)), parentId: agentIds.has(a.parentId) ? a.parentId : null, parentOutsideView: !!a.parentId && !agentIds.has(a.parentId)}));
 result.teams = rosterTeams.map(t => ({...t, businessIds: t.businessIds.filter(eligibleBusiness), memberIds: t.memberIds.filter(id => agentIds.has(id)), membershipCoverage: t.memberIds.every(id => agentIds.has(id)) ? 'complete' : 'filtered'}));
 if (!object(snapshots)) throw failure('invalid_business_projection_sources');
 for (const group of groups) {
  if (query.section && query.section !== group) continue;
  const source = snapshots[group];
  if (source === undefined) {result.gaps.push(group + '_source_unbound'); continue;}
  rootSnapshot(source, installationId, actorScope);
  if (!['complete', 'partial', 'unknown'].includes(source.coverage) || !Array.isArray(source.items) || source.items.length > 1000) throw failure('invalid_business_projection_source');
  const section = {state: source.state, coverage: source.coverage, checkedAt: source.checkedAt, items: [], observedCount: source.state === 'unavailable' ? null : 0};
  if (source.state !== 'current') result.gaps.push(group + '_source_' + source.state);
  if (source.coverage !== 'complete') result.gaps.push(group + '_coverage_' + source.coverage);
  if (source.state === 'stale') result.state = 'stale';
  if (source.state === 'unavailable') {result.sections[group] = section; continue;}
  const ids = new Set(), canonicalRefs = new Set();
  for (const row of source.items) {
   if (!object(row) || !token(row.id) || !token(row.canonicalRef) || !token(row.sourceRef) || !date(row.observedAt) || ids.has(row.id) || canonicalRefs.has(row.canonicalRef)) throw failure('invalid_business_source_record');
   ids.add(row.id); canonicalRefs.add(row.canonicalRef);
   if (!token(row.businessId)) {result.gaps.push('unclassified_business_record'); section.coverage = 'partial'; continue;}
   if (!businesses.has(row.businessId)) throw failure('foreign_business_source_record');
   if (!businesses.get(row.businessId).sourceRefs.includes(row.sourceRef)) throw failure('unbound_business_source_record');
   if (!eligibleBusiness(row.businessId)) continue;
   const worker = row.agentId ? agents.get(row.agentId) : null, team = row.teamId ? teams.get(row.teamId) : null;
   if (row.agentId && (!worker || !worker.businessIds.includes(row.businessId)) || row.teamId && (!team || !team.businessIds.includes(row.businessId))
    || worker && team && (!team.memberIds.includes(worker.id) || !worker.teamIds.includes(team.id))) throw failure('unassigned_business_worker');
   if (group === 'leverage' && (!worker && !team || !token(row.admissionRef) || !token(row.originalRequestRef) || !token(row.runRef))) {result.gaps.push('work_admission_not_proven'); section.coverage = 'partial'; continue;}
   if (group === 'decisions' && (!worker || !qualifiedDecision(row))) {result.gaps.push('agent_decision_not_proven'); section.coverage = 'partial'; continue;}
   const verified = qualifiedOutcome(row);
   if (group === 'hindsight' && !verified) {result.gaps.push('business_outcome_not_verified'); section.coverage = 'partial'; continue;}
   const status = group === 'leverage' && ['completed', 'done', 'succeeded'].includes(row.status) && !verified ? 'awaiting-outcome-verification' : text(row.status, 60) || 'unknown';
   if (query.agentId && row.agentId !== query.agentId || query.teamId && row.teamId !== query.teamId || query.status && status !== query.status || query.workType && row.workType !== query.workType) continue;
   const priority = token(row.priorityRef) && ['critical', 'high', 'normal', 'low'].includes(row.priority) ? row.priority : 'unknown';
   const projected = {id: row.id, businessId: row.businessId, workType: text(row.workType, 80) || 'unclassified',
    subjectRole: ['business', 'client', 'vendor', 'personal', 'unknown'].includes(row.subjectRole) ? row.subjectRole : 'unknown',
    agentId: worker?.id ?? null, teamId: team?.id ?? null, status, executionStatus: text(row.status, 60) || 'unknown',
    priority, priorityRef: priority !== 'unknown' ? row.priorityRef : null, nextAction: text(row.nextAction),
    canonicalRef: row.canonicalRef, sourceRef: row.sourceRef, observedAt: row.observedAt, title: text(row.title, 300),
    evidenceRefs: refs(row.evidenceRefs) ? [...row.evidenceRefs] : [],
    verification: verified ? {state: 'source-verified', resultRef: row.verification.resultRef, policyRef: row.verification.policyRef, evidenceRefs: [...row.verification.evidenceRefs]} : {state: 'unverified'}};
   for (const key of ['admissionRef', 'originalRequestRef', 'runRef', 'decisionRef', 'authorityRef', 'lessonRef']) if (token(row[key])) projected[key] = row[key];
   if (group === 'decisions') projected.decision = {kind: row.decisionType, state: row.decisionState, choice: text(row.choice), rationale: text(row.rationale, 2000), decidedAt: row.decidedAt, authorityValidation: row.authorityValidation, effectState: row.effectState, effectRef: token(row.effectRef) ? row.effectRef : null};
   if (group === 'hindsight') {projected.hindsightKind = 'verified-outcome'; projected.lesson = projectLesson(row, eligibleBusiness, result.gaps);}
   section.items.push(projected);
  }
  section.observedCount = section.items.length; result.sections[group] = section;
 }
 result.gaps = [...new Set(result.gaps)];
 if (result.gaps.length && result.state === 'current') result.state = 'partial';
 return result;
}
