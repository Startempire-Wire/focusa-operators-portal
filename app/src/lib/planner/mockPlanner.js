import { checkWipLimits, createDailyCloseout } from './index.js';

const completePacket = Object.freeze({
  outcome: 'Wire the verified pure planner model into the Today route as a synthetic daily briefing.',
  issueAndOwner: 'simplylucy-q7m / agent-today-planner',
  businessContext: 'SimplyLucy Chief-of-Staff control plane; synthetic preview only.',
  scope: 'Today route, planner UI components, synthetic planner fixture, route fixture tests, and handoff documentation.',
  exclusions: 'No live Beads/OpenClaw/Gmail/Calendar/credential access, no approvals, no sends, no task mutation, no deploy.',
  authority: 'Local UI composition and synthetic data only; all suggestions remain proposals awaiting human review.',
  worktreeResourceOwnership: 'C:/Users/preem/SimplyLucy-worktrees/today-planner branch app/today-planner.',
  inputs: 'AGENTS.md, chief-of-staff strategy, daily planner model handoff, integration QA notes, and app/src/lib/planner/index.js.',
  acceptanceCriteria: 'At most three proposed outcomes, WIP/urgency, ready vs blocked assignments, inspectable packet, decisions, verified-vs-pending samples, closeout/wait list, checks/build/smoke where feasible.',
  evidenceAndReporting: 'Commit owned paths only and write sanitized handoff with exact commands run and remaining live-adapter gates.',
  handoff: 'Independent read-only QA can inspect Today route, fixture tests, and handoff; live adapters remain gated.'
});

const blockedPacket = Object.freeze({
  ...completePacket,
  outcome: 'Connect live Beads/OpenClaw status into Today through a reviewed adapter.',
  issueAndOwner: 'future-live-adapter / unassigned',
  scope: 'Future adapter contract only after approval; not part of this bounded UI wiring.',
  authority: 'Blocked pending live-provider adapter approval and credential/resource owner assignment.',
  acceptanceCriteria: 'A reviewed read-only adapter supplies sanitized assignments without side effects.'
});

/** @type {import('./index.js').ProposedOutcome[]} */
const syntheticOutcomes = [
  {
    id: 'today-command-view',
    title: 'Make Today answer the morning command questions',
    portfolioArea: 'Chief of Staff control plane',
    impact: 5,
    urgency: 5,
    risk: 3,
    confidence: 5,
    effort: 2,
    readiness: 5,
    reversibility: 5,
    urgencyClass: 'critical'
  },
  {
    id: 'worker-visibility',
    title: 'Separate ready worker assignments from blocked lanes',
    portfolioArea: 'Delegated workforce and repeatable execution',
    impact: 5,
    urgency: 4,
    risk: 3,
    confidence: 5,
    effort: 2,
    readiness: 5,
    reversibility: 5,
    urgencyClass: 'high'
  },
  {
    id: 'review-queue',
    title: 'Route consequential decisions to Action Inbox review',
    portfolioArea: 'Controlled communication and action',
    impact: 4,
    urgency: 4,
    risk: 4,
    confidence: 4,
    effort: 2,
    readiness: 4,
    reversibility: 4,
    urgencyClass: 'high'
  },
  {
    id: 'live-beads-adapter',
    title: 'Connect live Beads/OpenClaw adapter',
    portfolioArea: 'Chief of Staff control plane',
    impact: 5,
    urgency: 3,
    risk: 5,
    confidence: 3,
    effort: 4,
    readiness: 1,
    reversibility: 3,
    urgencyClass: 'medium',
    blockers: ['Needs reviewed read-only adapter contract', 'Needs assigned credential/resource owner', 'Needs explicit approval before live provider access']
  }
];

export const syntheticPlannerFixture = Object.freeze({
  generatedLabel: 'SYNTHETIC Chief-of-Staff daily briefing',
  safetyLabel: 'Synthetic preview — suggestions are not approvals and no live systems were queried or changed.',
  changedSinceLastReview: [
    'Verified planner model is available as a pure dependency-free module.',
    'Today can now present a static Chief-of-Staff briefing using sanitized fixture records.',
    'Live adapters remain intentionally disconnected until reviewed and approved.'
  ],
  outcomes: syntheticOutcomes,
  assignments: [
    {
      id: 'today-planner-ui',
      owner: 'agent-today-planner',
      issueId: 'simplylucy-q7m',
      packet: completePacket,
      hasAuthority: true,
      credentialsReady: true,
      inputsReady: true,
      acceptanceTestReady: true
    },
    {
      id: 'live-adapter-gate',
      owner: 'unassigned-live-adapter-owner',
      issueId: 'future-live-adapter',
      packet: blockedPacket,
      hasAuthority: false,
      credentialsReady: false,
      inputsReady: false,
      acceptanceTestReady: false,
      blockers: ['No live adapter approval', 'No credential/resource owner assigned', 'No acceptance test for live data boundary']
    }
  ],
  completionClaims: [
    {
      id: 'fixture-model-tests',
      title: 'Sample: planner model fixture test result is documented',
      changedSystemsOrFiles: ['app/src/lib/planner/index.js'],
      verification: ['node app/src/lib/planner/planner.test.mjs'],
      durableDocumentation: ['docs/daily-planner-model-handoff.md']
    },
    {
      id: 'sample-live-adapter',
      title: 'Sample pending: live adapter connected',
      changedSystemsOrFiles: [],
      verification: [],
      durableDocumentation: []
    }
  ],
  decisions: [
    'Approve or defer a future read-only live Beads/OpenClaw adapter for /today and /work.',
    'Confirm which decisions Lucy may approve independently versus requiring the Engineer.',
    'Choose the next three portfolio outcomes after reviewing /strategy and current /work status.'
  ],
  carryForward: [
    'Keep live systems disconnected until adapter, authentication, and evidence gates are reviewed.',
    'Use /actions for approval decisions and /work for owner/blocker tracking.',
    'Preserve the daily WIP limit of no more than three critical portfolio outcomes.'
  ]
});

export const syntheticDailyBriefing = Object.freeze({
  label: syntheticPlannerFixture.generatedLabel,
  safetyLabel: syntheticPlannerFixture.safetyLabel,
  wip: checkWipLimits({
    criticalOutcomes: syntheticPlannerFixture.outcomes.filter((outcome) => outcome.urgencyClass === 'critical'),
    activeAssignments: syntheticPlannerFixture.assignments,
    activeSingletonResources: ['today-route-static-fixture']
  }),
  closeout: createDailyCloseout(syntheticPlannerFixture)
});
