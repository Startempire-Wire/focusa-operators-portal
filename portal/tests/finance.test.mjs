import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { createFinanceRunner } from '../server/finance-runner.mjs';
import { FinanceReader } from '../server/finance.mjs';
import { createFinanceCashSource } from '../server/finance-cash-source.mjs';
import { createPortalConnectionRuntime } from '../server/portal-connection-runtime.mjs';
import { normalizeWidgetSource } from '../shared/business-widgets.mjs';

const scope = { installationId: 'office', businessId: 'store', actor: 'reader', revision: 'v1' };
const accounts = ['novo', 'crimson'].map(provider => ({ provider, accountRef: provider + '-1', currency: 'USD', maxAgeSeconds: 900 }));
const time = '2027-01-01T00:00:00Z', now = () => Date.parse(time);
const novoTime = '2026-12-31T15:59:00-08:00';
function read(b) {
  return { ...b, lastAttempt: 'ok', proofRef: b.provider + '-proof', balanceKind: 'available', verifiedAt: time,
    document: b.provider === 'novo' ? {
      sources: { Novo: { available_usd: '12.34', observed_at: novoTime, freshness: 'fresh' } },
      source_coverage: { states: { Novo: 'fresh' } }
    } : { status: 'ok', balance_usd: 0, observed_at: time } };
}
const options = { ...scope, accounts, read, authorized: () => true, timeoutMs: 50, now };
const snapshot = overrides => new FinanceReader({ ...options, ...overrides }).snapshot(scope);

test('both banks, true zero and exact signed cents', async () => {
  const result = await snapshot();
  assert.equal(result.availableCents, 1234);
  assert.equal(result.accounts[1].availableCents, 0);
  assert.equal(result.accounts[0].observedAt, novoTime);
  const debit = await snapshot({ read(b) { const p = read(b); p.document.balance_usd = '-12.35'; return p; } });
  assert.equal(debit.availableCents, -1);
});

for (const field of ['installationId', 'businessId', 'actor', 'revision', 'provider', 'accountRef', 'currency']) {
  test(`reject foreign ${field} without losing other account`, async () => {
    const result = await snapshot({ read: b => b.provider === 'novo' ? { ...read(b), [field]: 'other' } : read(b) });
    assert.equal(result.accounts[0].state, 'binding_mismatch');
    assert.equal(result.accounts[1].availableCents, 0);
    assert.equal(result.availableCents, null);
    assert.equal(result.complete, false);
  });
}

test('deny invalid requests before any read', async () => {
  const reader = new FinanceReader({ ...options, read: () => assert.fail('unauthorized read') });
  for (const key of Object.keys(scope)) await assert.rejects(reader.snapshot({ ...scope, [key]: 'other' }), /Unassigned/);
  for (const bad of [[], [accounts[0], accounts[0]], [{ ...accounts[0], provider: 'constructor' }],
    [{ ...accounts[0], currency: 'EUR' }], [{ ...accounts[0], deadlineMs: 0 }]])
    assert.throws(() => new FinanceReader({ ...options, accounts: bad }), /binding/);
});

for (const [label, change, state] of [
  ['stale cutoff', p => p.document.sources.Novo.observed_at = '2026-12-31T23:45:00Z', 'stale'],
  ['missing freshness', p => delete p.document.source_coverage, 'partial'],
  ['reported stale', p => p.document.source_coverage.states.Novo = 'stale', 'stale'],
  ['invalid day', p => p.document.sources.Novo.observed_at = '2026-02-30T00:00:00Z', 'invalid_time'],
  ['future', p => p.verifiedAt = '2027-01-01T00:00:01Z', 'invalid_time'],
  ['verification before observation', p => p.verifiedAt = '2026-12-31T23:55:00Z', 'invalid_time'],
  ['no receipt', p => delete p.proofRef, 'unverified'],
  ['wrong balance type', p => p.balanceKind = 'ledger', 'unverified'],
  ['paused', p => p.lastAttempt = 'login_pause', 'login_pause'],
  ['owner required', p => p.lastAttempt = 'owner_verification_required', 'owner_verification_required'],
  ['missing amount', p => delete p.document.sources.Novo.available_usd, 'invalid_amount'],
  ['fractional cent', p => p.document.sources.Novo.available_usd = '1.234', 'invalid_amount']
]) test(label, async () => {
  const s = await snapshot({ read(b) { const p = read(b); if (b.provider === 'novo') change(p); return p; } });
  assert.equal(s.accounts[0].state, state);
  assert.equal(s.accounts[0].availableCents, null);
  assert.equal(s.availableCents, null);
  assert.equal(s.accounts[1].availableCents, 0);
});

test('Crimson calculation time and blocked login never stand in for a bank read', async () => {
  for (const status of ['ok', 'login_blocked']) {
    const s = await snapshot({ read(b) {
      const p = read(b);
      if (b.provider === 'crimson') p.document = { balance_usd: 100, computed_at: time, status };
      return p;
    } });
    assert.equal(s.accounts[1].state, status === 'ok' ? 'invalid_time' : 'login_blocked');
    assert.equal(s.availableCents, null);
  }
});

test('replayed proof and aggregate overflow fail closed', async () => {
  const repeated = await snapshot({ read: b => ({ ...read(b), proofRef: 'same' }) });
  assert.ok(repeated.accounts.every(a => a.state === 'duplicate_proof'));
  const big = await snapshot({ read(b) {
    const p = read(b); (p.document.sources?.Novo ?? p.document)[b.provider === 'novo' ? 'available_usd' : 'balance_usd'] = '50000000000000.00'; return p;
  } });
  assert.equal(big.availableCents, null);
  assert.equal(big.complete, false);
});

test('timeout aborts only the slow provider and failures never leak provider payloads', async () => {
  let signal;
  const result = await snapshot({ read(b, s) { if (b.provider === 'novo') return read(b); signal = s; return new Promise(() => {}); } });
  assert.equal(signal.aborted, true);
  assert.equal(result.accounts[1].state, 'timeout');
  assert.equal(result.accounts[0].availableCents, 1234);
  assert.equal(result.availableCents, null);
  const failed = await snapshot({ read() { throw Error('sensitive provider response'); } });
  assert.doesNotMatch(JSON.stringify(failed), /sensitive/);
  assert.ok(failed.accounts.every(a => a.state === 'unavailable'));
});

test('revocation during a read and caller cancellation discard late results', async () => {
  let allowed = true;
  const pending = snapshot({ authorized: () => allowed });
  allowed = false;
  assert.ok((await pending).accounts.every(a => a.state === 'revoked'));
  const c = new AbortController();
  const wait = new FinanceReader({ ...options, read: () => new Promise(() => {}) }).snapshot(scope, { signal: c.signal });
  c.abort();
  assert.ok((await wait).accounts.every(a => a.state === 'cancelled'));
});

function livePacket(b, at) {
  const p = read(b);
  p.verifiedAt = new Date(at).toISOString();
  p.proofRef += '-' + at;
  if (b.provider === 'novo') p.document.sources.Novo.observed_at = p.verifiedAt;
  else p.document.observed_at = p.verifiedAt;
  return p;
}
const scheduled = requestId => ({requestId, trigger: 'scheduled'});

test('manual reads discard late evidence when the selection changes or the HTTP client disconnects', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let selected = true;
  const signals = [];
  const runner = createFinanceRunner({ db, binding: options, now, canCollect: () => true,
    acquire(b, signal) { signals.push(signal); return livePacket(b, now()); } });
  const switched = runner.boardBinding.refresh('switch', undefined, () => selected);
  selected = false;
  assert.ok((await switched).every(r => r.state === 'revoked' && r.observedAt === null));
  assert.equal((await runner.position()).bank_cash, null);
  const controller = new AbortController();
  const aborted = runner.boardBinding.refresh('abort', controller.signal);
  controller.abort();
  assert.ok((await aborted).every(r => r.state === 'cancelled' && r.observedAt === null));
  assert.equal(signals.length, 4);
  assert.ok(signals.slice(-2).every(s => s.aborted));
  assert.equal((await runner.position()).bank_cash, null);
});

test('runner persists only qualified observations and rejects duplicate triggers and stale checkpoints', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let at = now(), calls = 0, allowed = true, old = false;
  const binding = { ...options, authorized: () => allowed };
  const host = { db, binding, now: () => at, canCollect: () => allowed,
    acquire: b => { calls++; return { ...livePacket(b, old ? at - 1 : at), privateData: 'never store this' }; } };
  const missing = createFinanceRunner({db,binding, now: host.now});
  assert.equal(missing.configured, false);
  assert.equal((await missing.run(scheduled('first')))[0].state, 'not_configured');
  const runner = createFinanceRunner(host);
  const first = runner.run(scheduled('first'));
  assert.ok((await runner.run({requestId:'manual',trigger:'manual'})).every(r => r.state === 'busy'));
  assert.ok((await first).every(r => r.scheduledStreak === 1));
  assert.equal((await missing.snapshot()).availableCents, 1234);
  const study = await runner.position({obligationsCents: 2000});
  assert.deepEqual([study.bank_cash, study.shortfall, study.coveragePercent], ['12.34', '7.66', '61.70']);
  assert.doesNotMatch(JSON.stringify(study), /accountRef|proofRef|businessId|-private|available_usd/);
  assert.equal((await runner.position({obligationsCents: 0})).coveragePercent, null);
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM portal_finance_observations').all()), /never store/);
  const restarted = createFinanceRunner(host);
  assert.ok((await restarted.run(scheduled('first'))).every(r => r.state === 'duplicate'));
  assert.equal(calls, 2);
  at += 300000;
  assert.ok((await restarted.run(scheduled('second'))).every(r => r.scheduledStreak === 2));
  assert.equal((await restarted.snapshot()).availableCents, 1234);
  assert.equal((await createFinanceRunner({...host,binding:{...binding,revision:'v2'}}).snapshot()).availableCents, null);
  allowed = false;
  assert.equal((await restarted.snapshot()).availableCents, null);
  assert.equal((await restarted.run(scheduled('third')))[0].state, 'revoked');
  assert.equal(calls, 4);
  allowed = true;
  assert.equal((await restarted.run(scheduled('third')))[0].state, 'replayed');
  at += 300000;
  old = true;
  assert.equal((await restarted.run(scheduled('fourth')))[0].state, 'stale');
  assert.equal((await restarted.snapshot()).availableCents, null);
});

test('expired lease fences a late result and a blocked provider cannot stall its peer', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let at = now(), finish;
  const host = {db, binding: options, now: () => at, canCollect: () => true,
    acquire: b => b.provider === 'novo' ? livePacket(b, at) : new Promise(resolve => { finish = () => resolve(livePacket(b, at)); })};
  const runner = createFinanceRunner(host);
  const inFlight = runner.run(scheduled('first'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await runner.snapshot()).accounts[0].availableCents, 1234);
  at += 5000;
  const next = createFinanceRunner({...host, acquire:b => b.provider === 'novo' ? livePacket(b, at) : {...b,lastAttempt:'login_blocked'}});
  assert.equal((await next.run(scheduled('second')))[1].state, 'login_blocked');
  finish();
  assert.equal((await inFlight)[1].state, 'fenced');
  const saved = await next.snapshot();
  assert.equal(saved.accounts[1].state, 'login_blocked');
  const position = await next.position({obligationsCents: 2000});
  assert.deepEqual([position.bank_cash, position.shortfall, position.coveragePercent], [null,null,null]);
  assert.deepEqual(position.observations.map(item => item.available), ['12.34',null]);
  assert.equal(saved.availableCents, null);
});

const type = 'cash-position', sourceId = 'bank', optionId = 'assigned';
const source = extra => createFinanceCashSource({ ...options, sourceId, optionId, ...extra });
test('card refuses unassigned source, option, card and installation', async () => {
  const a = source();
  for (const override of [{ sourceId: 'bad' }, { optionId: 'bad' }, { typeIds: ['revenue'] }, { installationId: 'bad' }])
    await assert.rejects(a.readSnapshot({ ...scope, sourceId, optionId, typeIds: [type], ...override }), /Unassigned/);
});

test('offline end to end: bank evidence → Portal SQLite selections → real cash card → stale and revoked', async t => {
  let allowed = true, at = now();
  const db = new DatabaseSync(':memory:');
  const runtime = createPortalConnectionRuntime({ db, installationId: scope.installationId, owners: [scope.actor],
    origin: 'https://office.example', providers: [source({ authorized: () => allowed, now: () => at })], now: () => at,
    config: { approvedSources: [{ id: sourceId, label: 'Bank', cardTypes: [type], options: [{ id: optionId, label: 'Assigned' }] }],
      defaults: [{ typeId: type, sourceId, optionId, enabled: true, refreshSeconds: 60 }] } });
  t.after(async () => { await runtime.ensureChecks(); db.close(); });
  async function render() {
    const result = await runtime.readSnapshot({ installationId: scope.installationId, typeIds: [type] });
    assert.doesNotMatch(JSON.stringify(result), /accountRef|businessId|available_usd|balance_usd/);
    return normalizeWidgetSource(type, result.sources[type], { now: at });
  }
  const first = await render();
  assert.equal(first.sourceVerified, true);
  assert.equal(first.metric.value, 12.34);
  assert.equal(first.evidence.length, 2);
  assert.equal(Date.parse(first.observedAt), Date.parse(novoTime));
  allowed = false;
  assert.equal((await render()).metric.value, null);
  allowed = true;
  at += 14 * 60 * 1000;
  const stale = await render();
  assert.equal(stale.sourceStatus, 'stale');
  assert.equal(stale.metric.value, null);
});
