/**
 * Chief-of-Staff daily planner model.
 *
 * Pure, dependency-free functions for adapting approved work sources into a daily
 * briefing. This module performs no network calls, task mutations, hidden
 * execution, sends, approvals, or UI orchestration. Adapters should translate
 * Beads, OpenClaw, UI, or other provider records into these stable shapes.
 *
 * Strategy source: docs/chief-of-staff-operating-strategy.md.
 */

/** @typedef {'critical'|'high'|'medium'|'low'} PlannerUrgency */
/** @typedef {'suggested'|'approved'|'rejected'|'deferred'} ApprovalState */
/** @typedef {'ready'|'blocked'} ReadinessState */
/** @typedef {'pending'|'verified'|'rejected'} CompletionClaimState */

/**
 * @typedef {object} ProposedOutcome
 * @property {string} id
 * @property {string} title
 * @property {string} portfolioArea
 * @property {number} impact Revenue, customer trust, time saved, risk reduced, or leverage; 0-5.
 * @property {number} urgency Real deadline/consequence; 0-5.
 * @property {number} risk Legal, regulated, financial, privacy, security, reputation, irreversibility; 0-5.
 * @property {number} confidence Evidence quality/corroboration; 0-5.
 * @property {number} effort Worker time, human attention, money, dependency cost; 0-5 where higher is more effort.
 * @property {number} readiness Authority, credentials, inputs, and acceptance test available; 0-5.
 * @property {number} reversibility Ease of rollback/correction; 0-5.
 * @property {PlannerUrgency=} urgencyClass Strategic default-order bucket.
 * @property {string[]=} blockers Exact decision, credential, dependency, or evidence needed.
 * @property {ApprovalState=} approvalState Suggestions are not approvals unless explicitly approved.
 */

/**
 * @typedef {object} AssignmentPacket
 * @property {string} outcome
 * @property {string} issueAndOwner
 * @property {string} businessContext
 * @property {string} scope
 * @property {string} exclusions
 * @property {string} authority
 * @property {string} worktreeResourceOwnership
 * @property {string} inputs
 * @property {string} acceptanceCriteria
 * @property {string} evidenceAndReporting
 * @property {string} handoff
 */

/**
 * @typedef {object} WorkerAssignment
 * @property {string} id
 * @property {string} owner
 * @property {string} issueId
 * @property {AssignmentPacket} packet
 * @property {boolean=} hasAuthority
 * @property {boolean=} credentialsReady
 * @property {boolean=} inputsReady
 * @property {boolean=} acceptanceTestReady
 * @property {string[]=} blockers
 * @property {ApprovalState=} approvalState
 */

/**
 * @typedef {object} WipSnapshot
 * @property {ProposedOutcome[]} criticalOutcomes
 * @property {WorkerAssignment[]} activeAssignments
 * @property {string[]} activeSingletonResources Shared credentials, installers, OAuth flows, production resources, or public surfaces.
 */

/**
 * @typedef {object} CompletionClaim
 * @property {string} id
 * @property {string} title
 * @property {string[]} changedSystemsOrFiles
 * @property {string[]} verification
 * @property {string[]} durableDocumentation
 * @property {CompletionClaimState=} state
 */

/** @type {ReadonlyArray<keyof AssignmentPacket>} */
export const REQUIRED_PACKET_FIELDS = Object.freeze([
  'outcome',
  'issueAndOwner',
  'businessContext',
  'scope',
  'exclusions',
  'authority',
  'worktreeResourceOwnership',
  'inputs',
  'acceptanceCriteria',
  'evidenceAndReporting',
  'handoff'
]);

const URGENCY_BUCKET_RANK = Object.freeze({ critical: 0, high: 1, medium: 2, low: 3 });

/** @param {unknown} value */
function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/** @param {number} value */
function clampScore(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(5, value));
}

/**
 * Strategy-aligned deterministic score. Effort lowers score; reversibility helps
 * but does not overpower impact/urgency/risk/readiness.
 * @param {ProposedOutcome} outcome
 */
export function scoreOutcome(outcome) {
  return (
    clampScore(outcome.impact) * 3 +
    clampScore(outcome.urgency) * 3 +
    clampScore(outcome.risk) * 2 +
    clampScore(outcome.readiness) * 2 +
    clampScore(outcome.confidence) +
    clampScore(outcome.reversibility) -
    clampScore(outcome.effort)
  );
}

/**
 * Select at most three daily outcomes, excluding blocked or rejected work.
 * Returns suggestions only; it does not approve or mutate source tasks.
 * @param {ProposedOutcome[]} outcomes
 * @param {{limit?: number}=} options
 */
export function selectTopOutcomes(outcomes, options = {}) {
  const requestedLimit = options.limit ?? 3;
  const limit = Number.isFinite(requestedLimit) ? Math.max(0, Math.min(Math.floor(requestedLimit), 3)) : 0;
  return [...outcomes]
    .filter((outcome) => (outcome.blockers ?? []).length === 0)
    .filter((outcome) => outcome.approvalState !== 'rejected' && outcome.approvalState !== 'deferred')
    .sort((a, b) => {
      const urgencyRank = (URGENCY_BUCKET_RANK[a.urgencyClass ?? 'medium'] ?? 2) - (URGENCY_BUCKET_RANK[b.urgencyClass ?? 'medium'] ?? 2);
      if (urgencyRank !== 0) return urgencyRank;
      const scoreDelta = scoreOutcome(b) - scoreOutcome(a);
      if (scoreDelta !== 0) return scoreDelta;
      const titleDelta = a.title.localeCompare(b.title);
      if (titleDelta !== 0) return titleDelta;
      return a.id.localeCompare(b.id);
    })
    .slice(0, limit)
    .map((outcome) => ({ ...outcome, approvalState: outcome.approvalState ?? 'suggested', plannerScore: scoreOutcome(outcome) }));
}

/**
 * @param {Partial<AssignmentPacket>} packet
 * @returns {{valid: boolean, missingFields: string[]}}
 */
export function validateAssignmentPacket(packet) {
  const missingFields = REQUIRED_PACKET_FIELDS.filter((field) => !nonEmptyString(packet?.[field]));
  return { valid: missingFields.length === 0, missingFields };
}

/**
 * Classify worker assignments. Ready requires a complete packet, authority,
 * credentials/inputs/acceptance tests, no explicit blockers, and not rejected.
 * @param {WorkerAssignment[]} assignments
 */
export function classifyAssignments(assignments) {
  return assignments.map((assignment) => {
    const packetValidation = validateAssignmentPacket(assignment.packet ?? {});
    const blockers = [...(assignment.blockers ?? [])];
    if (!packetValidation.valid) blockers.push(`Missing assignment packet fields: ${packetValidation.missingFields.join(', ')}`);
    if (assignment.hasAuthority !== true) blockers.push('Authority not available');
    if (assignment.credentialsReady !== true) blockers.push('Credential/resource dependency not ready');
    if (assignment.inputsReady !== true) blockers.push('Inputs/evidence not ready');
    if (assignment.acceptanceTestReady !== true) blockers.push('Acceptance test not ready');
    if (assignment.approvalState === 'rejected' || assignment.approvalState === 'deferred') blockers.push(`Assignment ${assignment.approvalState}`);
    const readiness = blockers.length === 0 ? 'ready' : 'blocked';
    return { ...assignment, readiness, blockers };
  });
}

/**
 * Enforce explicit strategy WIP limits.
 * @param {WipSnapshot} snapshot
 */
export function checkWipLimits(snapshot) {
  const violations = [];
  if ((snapshot.criticalOutcomes ?? []).length > 3) {
    violations.push('No more than three portfolio-level outcomes should be marked critical for the same day.');
  }

  const ownerCounts = new Map();
  for (const assignment of snapshot.activeAssignments ?? []) {
    ownerCounts.set(assignment.owner, (ownerCounts.get(assignment.owner) ?? 0) + 1);
  }
  for (const [owner, count] of ownerCounts) {
    if (count > 1) violations.push(`Worker ${owner} owns ${count} active issues; each worker owns one active Beads issue.`);
  }

  const resourceCounts = new Map();
  for (const resource of snapshot.activeSingletonResources ?? []) {
    resourceCounts.set(resource, (resourceCounts.get(resource) ?? 0) + 1);
  }
  for (const [resource, count] of resourceCounts) {
    if (count > 1) violations.push(`Singleton resource has ${count} active owners: ${resource}.`);
  }

  return { ok: violations.length === 0, violations };
}

/**
 * Completion requires verification and durable documentation. Claims without
 * both remain pending; this distinguishes accomplishments from unverified claims.
 * @param {CompletionClaim} claim
 */
export function verifyCompletionEvidence(claim) {
  const missing = [];
  if ((claim.changedSystemsOrFiles ?? []).length === 0) missing.push('changed systems/files');
  if ((claim.verification ?? []).length === 0) missing.push('verification evidence');
  if ((claim.durableDocumentation ?? []).length === 0) missing.push('durable documentation');
  return {
    ...claim,
    state: claim.state === 'rejected' ? 'rejected' : missing.length === 0 ? 'verified' : 'pending',
    missingEvidence: missing
  };
}

/**
 * Produce an end-of-day model summary without mutating any task system.
 * @param {{outcomes: ProposedOutcome[], assignments: WorkerAssignment[], completionClaims: CompletionClaim[], changedSinceLastReview?: string[], decisions?: string[], carryForward?: string[]}} input
 */
export function createDailyCloseout(input) {
  const selectedOutcomes = selectTopOutcomes(input.outcomes ?? []);
  const classifiedAssignments = classifyAssignments(input.assignments ?? []);
  const completionEvidence = (input.completionClaims ?? []).map(verifyCompletionEvidence);
  return {
    changedSinceLastReview: input.changedSinceLastReview ?? [],
    selectedOutcomeSuggestions: selectedOutcomes,
    readyAssignments: classifiedAssignments.filter((assignment) => assignment.readiness === 'ready'),
    blockedAssignments: classifiedAssignments.filter((assignment) => assignment.readiness === 'blocked'),
    verifiedAccomplishments: completionEvidence.filter((claim) => claim.state === 'verified'),
    pendingClaims: completionEvidence.filter((claim) => claim.state !== 'verified'),
    decisions: input.decisions ?? [],
    carryForward: input.carryForward ?? [],
    explicitWaitList: (input.outcomes ?? []).filter((outcome) => (outcome.blockers ?? []).length > 0 || outcome.approvalState === 'deferred')
  };
}
