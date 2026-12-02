import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { syntheticDailyBriefing, syntheticPlannerFixture } from './mockPlanner.js';

assert.equal(syntheticDailyBriefing.label, 'SYNTHETIC Chief-of-Staff daily briefing');
assert.match(syntheticDailyBriefing.safetyLabel, /suggestions are not approvals/i);
assert.equal(syntheticDailyBriefing.closeout.selectedOutcomeSuggestions.length <= 3, true, 'Today briefing proposes at most three outcomes');
assert.equal(
  syntheticDailyBriefing.closeout.selectedOutcomeSuggestions.every((outcome) => outcome.approvalState === 'suggested'),
  true,
  'Today outcome cards remain suggestions, not approvals'
);
assert.equal(syntheticDailyBriefing.closeout.readyAssignments.length, 1, 'fixture includes a clearly ready assignment');
assert.equal(syntheticDailyBriefing.closeout.blockedAssignments.length, 1, 'fixture includes a clearly blocked assignment');
assert.match(
  syntheticDailyBriefing.closeout.blockedAssignments[0].blockers.join('\n'),
  /No live adapter approval|Authority not available/,
  'blocked assignment states explicit missing approval/authority'
);
assert.equal(syntheticDailyBriefing.closeout.verifiedAccomplishments.length, 1, 'fixture includes one verified sample accomplishment');
assert.equal(syntheticDailyBriefing.closeout.pendingClaims.length, 1, 'fixture includes one pending sample accomplishment');
assert.match(
  syntheticDailyBriefing.closeout.pendingClaims[0].title,
  /Sample pending/i,
  'pending accomplishment label must not imply real completed live work'
);
assert.equal(syntheticDailyBriefing.wip.ok, true, 'synthetic WIP snapshot stays within strategy limits');
assert.equal(
  syntheticDailyBriefing.closeout.explicitWaitList.some((item) => item.id === 'live-beads-adapter'),
  true,
  'blocked live adapter is carried to the wait list'
);

const todayRoute = readFileSync(new URL('../../routes/today/+page.svelte', import.meta.url), 'utf8');
assert.doesNotMatch(todayRoute, /syntheticDailyBriefing|mockPlanner/, 'Production Today must not render synthetic planner data');
assert.match(todayRoute, /<SystemView view="today"\s*\/>|<ExecutiveToday\s*\/>/, 'Today keeps the newer source-backed view');

const component = readFileSync(new URL('./components/TodayBriefing.svelte', import.meta.url), 'utf8');
for (const href of ['/strategy', '/work', '/actions']) {
  assert.match(component, new RegExp(`href="${href}"`), `briefing links naturally to ${href}`);
}
assert.match(component, /<details class="assignment"/, 'ready packet is inspectable with details/summary');
assert.match(component, /<details class="assignment blocked"/, 'blocked packet is inspectable with details/summary');
assert.match(component, /not real work completed/, 'pending sample explicitly avoids claiming real completion');

assert.equal(
  syntheticPlannerFixture.outcomes.filter((outcome) => outcome.urgencyClass === 'critical' && (outcome.blockers ?? []).length === 0).length,
  1,
  'fixture keeps critical urgency focused'
);

console.log('today planner fixture tests passed');
