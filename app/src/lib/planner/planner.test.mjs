import assert from 'node:assert/strict';
import {
  checkWipLimits,
  classifyAssignments,
  createDailyCloseout,
  selectTopOutcomes,
  validateAssignmentPacket,
  verifyCompletionEvidence
} from './index.js';

const completePacket = Object.freeze({
  outcome: 'Daily planner model exists with pure functions and tests.',
  issueAndOwner: 'simplylucy-q7m / agent-daily-planner',
  businessContext: 'SimplyLucy Chief-of-Staff control plane',
  scope: 'app/src/lib/planner/** only',
  exclusions: 'No UI orchestration, sends, approvals, task mutation, network calls, or credentials.',
  authority: 'Local model and synthetic tests only; suggestions are not approvals.',
  worktreeResourceOwnership: 'C:/Users/preem/SimplyLucy-worktrees/daily-planner branch app/daily-planner',
  inputs: 'AGENTS.md and chief-of-staff strategy rules.',
  acceptanceCriteria: 'Deterministic priority, blocker exclusion, WIP, packet, and evidence tests pass.',
  evidenceAndReporting: 'Record changed paths, checks, and blockers in handoff.',
  handoff: 'Lead integrates model behind UI adapter later.'
});

const outcomes = [
  {
    id: 'security-risk',
    title: 'Resolve protected auth gap',
    portfolioArea: 'Trusted operating foundation',
    impact: 5,
    urgency: 5,
    risk: 5,
    confidence: 4,
    effort: 2,
    readiness: 5,
    reversibility: 3,
    urgencyClass: 'critical'
  },
  {
    id: 'customer-commitment',
    title: 'Answer revenue-critical customer commitment',
    portfolioArea: 'Revenue, customers, and reputation',
    impact: 5,
    urgency: 4,
    risk: 3,
    confidence: 5,
    effort: 2,
    readiness: 5,
    reversibility: 4,
    urgencyClass: 'high'
  },
  {
    id: 'foundation',
    title: 'Document assignment packets',
    portfolioArea: 'Delegated workforce and repeatable execution',
    impact: 4,
    urgency: 3,
    risk: 2,
    confidence: 5,
    effort: 1,
    readiness: 5,
    reversibility: 5,
    urgencyClass: 'medium'
  },
  {
    id: 'blocked-high-score',
    title: 'Blocked payroll filing',
    portfolioArea: 'Agil Tax',
    impact: 5,
    urgency: 5,
    risk: 5,
    confidence: 5,
    effort: 1,
    readiness: 1,
    reversibility: 2,
    urgencyClass: 'critical',
    blockers: ['Need authorized filing decision']
  },
  {
    id: 'speculative',
    title: 'Speculative channel experiment',
    portfolioArea: 'Growth',
    impact: 2,
    urgency: 1,
    risk: 1,
    confidence: 2,
    effort: 4,
    readiness: 3,
    reversibility: 5,
    urgencyClass: 'low'
  }
];

const selected = selectTopOutcomes(outcomes);
assert.deepEqual(
  selected.map((outcome) => outcome.id),
  ['security-risk', 'customer-commitment', 'foundation'],
  'selects deterministic top three according to strategy defaults'
);
assert.equal(selected.every((outcome) => outcome.approvalState === 'suggested'), true, 'selected outcomes remain suggestions, not approvals');
assert.equal(selected.some((outcome) => outcome.id === 'blocked-high-score'), false, 'blocked tasks are excluded from top outcomes');

const packetValidation = validateAssignmentPacket({ ...completePacket, handoff: '' });
assert.equal(packetValidation.valid, false, 'packet missing required field is invalid');
assert.deepEqual(packetValidation.missingFields, ['handoff']);
assert.equal(validateAssignmentPacket(completePacket).valid, true, 'complete strategy assignment packet is valid');

const classified = classifyAssignments([
  {
    id: 'ready-worker',
    owner: 'agent-a',
    issueId: 'simplylucy-ready',
    packet: completePacket,
    hasAuthority: true,
    credentialsReady: true,
    inputsReady: true,
    acceptanceTestReady: true
  },
  {
    id: 'blocked-worker',
    owner: 'agent-b',
    issueId: 'simplylucy-blocked',
    packet: completePacket,
    hasAuthority: false,
    credentialsReady: true,
    inputsReady: true,
    acceptanceTestReady: true
  }
]);
assert.equal(classified.find((assignment) => assignment.id === 'ready-worker').readiness, 'ready');
assert.equal(classified.find((assignment) => assignment.id === 'blocked-worker').readiness, 'blocked');
assert.match(classified.find((assignment) => assignment.id === 'blocked-worker').blockers.join('\n'), /Authority not available/);

const wip = checkWipLimits({
  criticalOutcomes: outcomes.slice(0, 4),
  activeAssignments: [
    { id: 'one', owner: 'agent-a', issueId: 'a-1', packet: completePacket },
    { id: 'two', owner: 'agent-a', issueId: 'a-2', packet: completePacket }
  ],
  activeSingletonResources: ['oauth:lucy-google', 'oauth:lucy-google']
});
assert.equal(wip.ok, false, 'detects WIP limit violations');
assert.equal(wip.violations.length, 3, 'detects critical outcome, worker issue, and singleton resource boundaries');
assert.equal(checkWipLimits({ criticalOutcomes: outcomes.slice(0, 3), activeAssignments: classified, activeSingletonResources: ['vps'] }).ok, true);

const unverified = verifyCompletionEvidence({
  id: 'claim-1',
  title: 'Implemented thing',
  changedSystemsOrFiles: ['app/src/lib/planner/index.js'],
  verification: [],
  durableDocumentation: ['docs/daily-planner-model-handoff.md']
});
assert.equal(unverified.state, 'pending', 'completion claim without verification remains pending');
assert.deepEqual(unverified.missingEvidence, ['verification evidence']);

const verified = verifyCompletionEvidence({
  id: 'claim-2',
  title: 'Verified thing',
  changedSystemsOrFiles: ['app/src/lib/planner/index.js'],
  verification: ['node app/src/lib/planner/planner.test.mjs'],
  durableDocumentation: ['docs/daily-planner-model-handoff.md']
});
assert.equal(verified.state, 'verified', 'completion claim with changes, checks, and docs is verified');

const closeout = createDailyCloseout({
  outcomes,
  assignments: classified,
  completionClaims: [unverified, verified],
  decisions: ['Ask lead to wire UI adapter after route contracts stabilize.']
});
assert.deepEqual(closeout.selectedOutcomeSuggestions.map((outcome) => outcome.id), ['security-risk', 'customer-commitment', 'foundation']);
assert.equal(closeout.readyAssignments.length, 1);
assert.equal(closeout.blockedAssignments.length, 1);
assert.equal(closeout.verifiedAccomplishments.length, 1);
assert.equal(closeout.pendingClaims.length, 1);
assert.equal(closeout.explicitWaitList.some((outcome) => outcome.id === 'blocked-high-score'), true);

for (const field of ['hasAuthority', 'credentialsReady', 'inputsReady', 'acceptanceTestReady']) {
  const incomplete = { ...classified[0] };
  delete incomplete[field];
  assert.equal(classifyAssignments([incomplete])[0].readiness, 'blocked', `unknown ${field} must fail closed`);
}
assert.equal(selectTopOutcomes(outcomes, { limit: -1 }).length, 0);
assert.equal(selectTopOutcomes(outcomes, { limit: 1.9 }).length, 1);
assert.equal(selectTopOutcomes(outcomes, { limit: NaN }).length, 0);
assert.equal(verifyCompletionEvidence({ ...verified, state: 'rejected' }).state, 'rejected');
console.log('planner model tests passed');
