import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDemoProposal } from './demoProposal.ts';
const create = input => buildDemoProposal(input, 'local-demo-test', '2026-09-05T00:00:00.000Z');
test('blank and oversized text cannot become proposals', () => {
  for (const text of ['', ' \n\t', 'x'.repeat(10001)]) assert.throws(() => create({ text, source: 'text' }));
});
test('10,000 characters accepted and surrounding whitespace trimmed', () => {
  assert.equal(create({ text: 'x'.repeat(10000), source: 'text' }).action.summary.length, 10000);
  assert.equal(create({ text: '  Synthetic request\n', source: 'text' }).action.summary, 'Synthetic request');
});
test('proposal remains unapproved/unexecuted and local activity is unverified', () => {
  const { action, event } = create({ text: 'Synthetic request', source: 'text' });
  assert.equal(action.status, 'needs_review');
  assert.equal(action.approvalRequired, 'engineer');
  assert.equal(action.businessContext, 'Unknown');
  assert.equal(action.riskLevel, 'high');
  assert.equal(event.eventType, 'proposal_created');
  assert.equal(event.targetRef, action.id);
  assert.equal(event.verificationStatus, 'pending');
  assert.equal(event.approvalId, undefined);
  assert.deepEqual(action.evidenceRefs, []);
});
test('corrected transcript preserves source and exact supplied text, not inferred intent', () => {
  const input = { text: '<img src=x onerror=alert(1)>', source: 'voice', transcriptRef: 'synthetic-transcript' };
  const { action } = create(input);
  assert.equal(action.summary, input.text);
  assert.equal(action.transcriptRef, input.transcriptRef);
  assert.equal(action.sourceType, 'voice');
  assert.throws(() => create({ text: 'test', source: 'email' }));
});
