// Host calls run() from its existing scheduler or approved manual action. No timer or login on board reads.
import { FinanceReader } from './finance.mjs';

const scopeKey = b => JSON.stringify([b.installationId, b.businessId, b.provider, b.accountRef, b.currency]);
const generation = b => JSON.stringify([b.actor, b.revision]);
const instant = t => new Date(t).toISOString();
const money = n => {
  const value = BigInt(n);
  const digits = String(value < 0n ? -value : value).padStart(3, '0');
  return `${value < 0n ? '-' : ''}${digits.slice(0,-2)}.${digits.slice(-2)}`;
};

// Keep only the qualified observation, not browser content, credentials or a second transaction ledger.
function envelope(binding, row) {
  const observed_at = row.observedAt, amount = money(row.availableCents);
  const document = binding.provider === 'novo' ? {
    sources: { Novo: { available_usd: amount, observed_at, freshness: 'fresh' } },
    source_coverage: { states: { Novo: 'fresh' } }
  } : { balance_usd: amount, observed_at, status: 'ok' };
  return { ...binding, document, balanceKind: 'available', lastAttempt: 'ok',
    proofRef: row.proofRef, verifiedAt: row.verifiedAt };
}

export function createFinanceRunner({ db, binding, acquire = null, canCollect, now = Date.now }) {
  if (!db || typeof db.prepare !== 'function' || (acquire !== null &&
      (typeof acquire !== 'function' || typeof canCollect !== 'function'))) throw Error('Invalid finance runner');
  const { installationId, businessId, actor, revision, accounts, authorized, timeoutMs } = binding;
  const scope = Object.freeze({ installationId, businessId, actor, revision });
  const permitted = b => {
    try { return canCollect(b) === true; } catch { return false; }
  };
  const read = b => {
    const assigned = jobs.find(job => scopeKey(job.b) === scopeKey(b) && generation(job.b) === generation(b));
    if (!assigned || authorized(assigned.b) !== true) return { lastAttempt: 'revoked' };
    const last = latest.get(scopeKey(b));
    if (!last || last.generation !== generation(b)) return { ...b, lastAttempt: 'unavailable' };
    if (last.state !== 'fresh') return { ...b, lastAttempt: last.state === 'running' ? 'partial' : last.state };
    return JSON.parse(last.packet);
  };
  // Validate the entire account set, including duplicate identities, before creating state.
  const boardBinding = Object.freeze({ ...binding, accounts: structuredClone(accounts), now, read, position,
    refreshReceipt: acquire === null ? null : requestId => jobs.map(({b}) => {
      const result = state => ({provider:b.provider, state, checkedAt:null, observedAt:null});
      if (!permitted(b) || authorized(b) !== true) return result('revoked');
      const row = receipt.get(scopeKey(b), generation(b), requestId);
      if (!row) return result('not_found');
      if (row.state === 'running') return result(row.expires <= now() ? 'expired' : 'running');
      // Receipt history is not a current bank observation. Never join to a newer balance.
      return {...result(row.state === 'fresh' ? 'completed' : row.state),
        checkedAt: row.finished == null ? null : instant(row.finished)};
    }),
    refresh: acquire === null ? null : async (requestId, signal, stillSelected) => {
      const rows = await run({ requestId, trigger: 'manual', signal, stillSelected });
      return rows.map(({state, checkedAt, observedAt}, index) => ({ provider: jobs[index].b.provider, state,
        checkedAt: checkedAt ?? null, observedAt: observedAt ?? null }));
    } });
  const reader = new FinanceReader(boardBinding);
  const jobs = accounts.map(account => {
    const b = Object.freeze({ ...scope, provider: account.provider, accountRef: account.accountRef,
      currency: account.currency, maxAgeSeconds: account.maxAgeSeconds, deadlineMs: account.deadlineMs ?? timeoutMs ?? 3000 });
    return { b, source: context => new FinanceReader({ ...scope, accounts: [b], now, authorized: permitted,
      read: (assigned, signal) => acquire(assigned, signal, context) }) };
  });
  db.exec(`CREATE TABLE IF NOT EXISTS portal_finance_reads(
    resource TEXT NOT NULL, generation TEXT NOT NULL, request TEXT NOT NULL, trigger TEXT NOT NULL,
    started INTEGER NOT NULL, expires INTEGER NOT NULL, finished INTEGER, state TEXT NOT NULL,
    PRIMARY KEY(resource,generation,request));
    CREATE UNIQUE INDEX IF NOT EXISTS portal_finance_one_read ON portal_finance_reads(resource) WHERE state='running';
    CREATE TABLE IF NOT EXISTS portal_finance_observations(
    resource TEXT PRIMARY KEY, generation TEXT NOT NULL, state TEXT NOT NULL, packet TEXT,
    last_proof TEXT, observed INTEGER, scheduled_streak INTEGER NOT NULL DEFAULT 0);`);
  const latest = db.prepare('SELECT * FROM portal_finance_observations WHERE resource=?');
  const receipt = db.prepare(`SELECT state,finished,expires FROM portal_finance_reads
    WHERE resource=? AND generation=? AND request=? AND trigger='manual'`);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  async function collect({ b, source }, request, trigger, signal, stillSelected) {
    const resource = scopeKey(b), gen = generation(b), key = [resource, gen, request];
    const result = state => ({ accountRef: b.accountRef, state });
    if (!acquire) return result('not_configured');
    if (!permitted(b) || !stillSelected()) return result('revoked');
    if (signal?.aborted) return result('cancelled');
    const start = now();
    const denied = transaction(() => {
      db.prepare("UPDATE portal_finance_reads SET state='expired',finished=? WHERE resource=? AND state='running' AND expires<=?").run(start, resource, start);
      if (db.prepare('SELECT 1 FROM portal_finance_reads WHERE resource=? AND generation=? AND request=?').get(...key)) return 'duplicate';
      if (db.prepare("SELECT 1 FROM portal_finance_reads WHERE resource=? AND state='running'").get(resource)) return 'busy';
      db.prepare("INSERT INTO portal_finance_reads VALUES(?,?,?,?,?,?,NULL,'running')").run(...key, trigger, start, start + b.deadlineMs + 1000);
      db.prepare(`INSERT INTO portal_finance_observations(resource,generation,state) VALUES(?,?,'running')
        ON CONFLICT(resource) DO UPDATE SET generation=excluded.generation,state='running',packet=NULL,
        scheduled_streak=CASE WHEN generation=excluded.generation AND state='fresh' THEN scheduled_streak ELSE 0 END`).run(resource,gen);
      return null;
    });
    if (denied) return result(denied);
    const [row] = (await source(Object.freeze({requestId:request, trigger})).snapshot(scope, { signal })).accounts;
    // Check the connections store outside the observation transaction (hosts may share a DB).
    let selected = false;
    try { selected = stillSelected() === true && authorized(b) === true; } catch { selected = false; }
    return transaction(() => {
      const end = now(), last = latest.get(resource);
      let state = !selected || !permitted(b) ? 'revoked' : signal?.aborted ? 'cancelled' : row.state;
      const at = Date.parse(row.observedAt);
      if (state === 'fresh' && (last.last_proof === row.proofRef || (last.observed != null && last.observed >= at))) state = 'replayed';
      if (state === 'fresh' && (at < start || end - at >= b.maxAgeSeconds * 1000)) state = 'stale';
      const claim = db.prepare(`UPDATE portal_finance_reads SET state=?,finished=? WHERE resource=? AND generation=? AND request=?
        AND state='running' AND started<=? AND expires>?`).run(state,end,...key,end,end);
      if (!claim.changes) return result('fenced');
      const fresh = state === 'fresh';
      const previousFresh = last.observed != null && at - last.observed < b.maxAgeSeconds * 1000;
      const streak = fresh && trigger === 'scheduled' ? (previousFresh ? last.scheduled_streak : 0) + 1 : 0;
      const packet = fresh ? JSON.stringify(envelope(b, row)) : null;
      db.prepare(`UPDATE portal_finance_observations SET state=?,packet=?,last_proof=?,observed=?,scheduled_streak=?
        WHERE resource=? AND generation=?`).run(state, packet, fresh ? row.proofRef : last.last_proof,
        fresh ? at : last.observed, streak, resource, gen);
      if (fresh && latest.get(resource).packet !== packet) throw Error('Finance observation readback mismatch');
      return { ...result(state), scheduledStreak: streak, checkedAt: instant(end), observedAt: fresh ? instant(at) : null };
    });
  }
  function run({ requestId, trigger = 'manual', signal, stillSelected = () => true }) {
    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_.:-]{1,128}$/.test(requestId) || !['scheduled','manual'].includes(trigger))
      throw Error('Invalid finance request');
    return Promise.all(jobs.map(job => collect(job, requestId, trigger, signal, stillSelected)));
  }
  return {
    configured: acquire !== null,
    boardBinding,
    snapshot: options => reader.snapshot(scope, options),
    // Authenticated finance consumers only: never pass account IDs, proof references or raw bank documents to Study.
    position, run
  };
  async function position({ obligationsCents = null, signal } = {}) {
      const result = await reader.snapshot(scope, { signal });
      const available = result.complete ? result.availableCents : null;
      const owed = Number.isSafeInteger(obligationsCents) && obligationsCents >= 0 ? obligationsCents : null;
      const gap = available === null || owed === null ? null : BigInt(owed) - BigInt(available);
      const coverage = available === null || !owed ? null :
        (BigInt(Math.abs(available)) * 10000n + BigInt(owed) / 2n) / BigInt(owed) * (available < 0 ? -1n : 1n);
      return {
        schema: 'portal.finance.position.v1', configured: acquire !== null, checkedAt: result.checkedAt,
        bank_cash: available === null ? null : money(available), currency: result.currency,
        shortfall: gap === null ? null : money(gap > 0n ? gap : 0n),
        coveragePercent: coverage === null ? null : money(coverage),
        observations: result.accounts.map(({ provider, state, observedAt, availableCents }) => ({
          provider, state, observedAt, available: state === 'fresh' ? money(availableCents) : null
        }))
      };
  }
}
