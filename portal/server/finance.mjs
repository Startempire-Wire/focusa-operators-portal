// Server only. Read authorized observations; never log in or start a sync on a page read.
const failures = new Set(['login_blocked', 'owner_verification_required', 'login_pause',
  'timeout', 'failed', 'unavailable', 'partial', 'revoked', 'stale']);
const id = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(v);
const scopeKeys = ['installationId', 'businessId', 'actor', 'revision'];
const accountKeys = [...scopeKeys, 'provider', 'accountRef', 'currency'];
const matches = (keys, expected, actual) => keys.every(k => actual?.[k] === expected[k]);

// Keep provider document shapes here. A job completion timestamp isn't bank evidence.
const adapters = {
  novo(doc) {
    const n = doc?.sources?.Novo;
    const states = [n?.freshness, doc?.source_coverage?.states?.Novo];
    return { amount: n?.available_usd, time: n?.observed_at,
      status: states.every(s => s === 'fresh') ? 'ok' : states.includes('stale') ? 'stale' : 'partial' };
  },
  crimson(doc) {
    return { amount: doc?.balance_usd, time: doc?.observed_at, status: doc?.status };
  }
};

function cents(value) {
  if (!['number', 'string'].includes(typeof value)) return null;
  const parts = /^(-?)(\d{1,14})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!parts) return null;
  const n = Number(parts[2] + (parts[3] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(n) ? (parts[1] ? -n : n) : null;
}

function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) return NaN;
  const day = value.slice(0, 10);
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().startsWith(day) ? Date.parse(value) : NaN;
}

function unavailable({ accountRef, provider }, state) {
  return { accountRef, provider, state, observedAt: null, verifiedAt: null, availableCents: null };
}

function qualify(binding, packet, now) {
  const { accountRef, provider, maxAgeSeconds } = binding;
  const fail = state => unavailable(binding, state);
  if (!matches(accountKeys, binding, packet)) return fail('binding_mismatch');
  if (packet.lastAttempt !== 'ok') return fail(failures.has(packet.lastAttempt) ? packet.lastAttempt : 'unverified');
  const { amount, time, status } = adapters[provider](packet.document);
  if (status !== 'ok') return fail(failures.has(status) ? status : 'unverified');
  if (!id(packet.proofRef) || packet.balanceKind !== 'available') return fail('unverified');
  const at = timestamp(time), verified = timestamp(packet.verifiedAt);
  if (!(at <= verified && verified <= now)) return fail('invalid_time');
  if (now - at >= maxAgeSeconds * 1000) return { ...fail('stale'), observedAt: time };
  const availableCents = cents(amount);
  if (availableCents === null) return fail('invalid_amount');
  return { accountRef, provider, observedAt: time, verifiedAt: packet.verifiedAt,
    proofRef: packet.proofRef, state: 'fresh', availableCents };
}

export class FinanceReader {
  #accounts;
  #read;
  #authorized;
  #now;
  constructor({ installationId, businessId, actor, revision, accounts, read, authorized, now = Date.now, timeoutMs = 3000 }) {
    const scope = { installationId, businessId, actor, revision };
    if (!Object.values(scope).every(id) || !Array.isArray(accounts) || !accounts.length || accounts.length > 32 ||
        ![read, authorized, now].every(f => typeof f === 'function')) throw new TypeError('Invalid finance binding');
    const seen = new Set();
    this.#accounts = accounts.map(({ provider, accountRef, currency, maxAgeSeconds, deadlineMs = timeoutMs }) => {
      if (!id(accountRef) || seen.has(accountRef) || !id(provider) || !Object.hasOwn(adapters, provider) ||
          currency !== 'USD' || !Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 86400 ||
          !Number.isInteger(deadlineMs) || deadlineMs < 1 || deadlineMs > 30000)
        throw new TypeError('Invalid or duplicate account binding');
      seen.add(accountRef);
      return Object.freeze({ ...scope, accountRef, provider, currency, maxAgeSeconds, deadlineMs });
    });
    this.#read = read;
    this.#authorized = authorized;
    this.#now = now;
  }

  // Authorization is a synchronous, fail-closed check against current protected host state.
  #allowed(binding) {
    try { return this.#authorized(binding) === true; } catch { return false; }
  }

  async #load(binding, parent) {
    if (!this.#allowed(binding)) return { error: 'revoked' };
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (parent?.aborted) return { error: 'cancelled' };
    parent?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, binding.deadlineMs);
    try {
      const stopped = new Promise(resolve => controller.signal.addEventListener('abort', () =>
        resolve({ error: parent?.aborted ? 'cancelled' : 'timeout' }), { once: true }));
      const result = Promise.resolve(this.#read(binding, controller.signal)).then(packet => ({ packet }));
      return await Promise.race([stopped, result]);
    } catch { return { error: 'unavailable' }; }
    finally { clearTimeout(timer); parent?.removeEventListener('abort', cancel); }
  }

  async snapshot(scope, { signal } = {}) {
    if (!matches(scopeKeys, this.#accounts[0], scope)) throw new Error('Unassigned finance scope');
    const rows = await Promise.all(this.#accounts.map(b => this.#load(b, signal)));
    const now = this.#now();
    if (!Number.isSafeInteger(now) || !Number.isFinite(+new Date(now))) throw new Error('Invalid clock');
    const proofs = new Set(), duplicates = new Set();
    const accounts = rows.map(({ error, packet }, i) => {
      const b = this.#accounts[i];
      const failure = signal?.aborted ? 'cancelled' : !this.#allowed(b) ? 'revoked' : error;
      if (failure) return unavailable(b, failure);
      const row = qualify(b, packet, now);
      if (row.state === 'fresh') {
        if (proofs.has(row.proofRef)) {
          duplicates.add(row.proofRef);
          return unavailable(b, 'duplicate_proof');
        }
        proofs.add(row.proofRef);
      }
      return row;
    }).map(row => duplicates.has(row.proofRef) ? unavailable(row, 'duplicate_proof') : row);
    const sum = accounts.every(a => a.state === 'fresh')
      ? Number(accounts.reduce((s, a) => s + BigInt(a.availableCents), 0n)) : null;
    const complete = Number.isSafeInteger(sum);
    const { installationId, businessId, revision } = this.#accounts[0];
    return { schema: 'portal.finance.snapshot.v1', installationId, businessId, revision, currency: 'USD',
      checkedAt: new Date(now).toISOString(), complete, availableCents: complete ? sum : null, accounts };
  }
}
