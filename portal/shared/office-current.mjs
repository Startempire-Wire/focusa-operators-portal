/** @typedef {import('../app/src/lib/executive/officeSignal').Projection} Projection */
/** @param {Projection} p */
export function officeProjectionIdentity(p) {
  return JSON.stringify(['domain', 'environment', 'tenant', 'kind', 'id'].map(k => p.source_ref[/** @type {keyof Projection['source_ref']} */ (k)]));
}
/** Evaluate at read/display time; never extend expiry or promote source uncertainty.
 * @param {Projection} p @param {number} now
 * @returns {'fresh'|'stale'|'unknown'|'unavailable'|'future'} */
export function effectiveOfficeFreshness(p, now) {
  const observed = Date.parse(p.observed_at), expires = Date.parse(p.expires_at);
  if (p.freshness === 'unavailable') return 'unavailable';
  if (!Number.isFinite(now) || !Number.isFinite(observed) || !Number.isFinite(expires) || expires <= observed) return 'unknown';
  if (observed > now) return 'future';
  if (expires <= now) return 'stale';
  return p.freshness;
}
/** @param {Projection} p @param {number} now @returns {Projection} */
export function evaluateOfficeProjection(p, now) {
  const freshness = effectiveOfficeFreshness(p, now);
  return { ...p, freshness: freshness === 'future' ? 'unknown' : freshness };
}
/** Only collapse repeated attention for the same qualified related resources.
 * Summary equality alone must never merge unrelated clients or business records.
 * @param {Projection} p */
function attentionIdentity(p) {
  const anchors = (p.related_refs ?? []).filter(r => !['run', 'outcome', 'evidence', 'attention'].includes(r.kind))
    .map(r => JSON.stringify([r.domain, r.environment, r.tenant, r.kind, r.id])).sort();
  if (!anchors.length) return officeProjectionIdentity(p);
  return JSON.stringify([p.source_ref.domain, p.source_ref.environment, p.source_ref.tenant,
    p.producer, p.summary.trim().replace(/\s+/g, ' '), anchors]);
}
/** Default views only. Audit/history callers retain the unfiltered evidence.
 * Latest evidence wins BEFORE freshness filtering: expired/resolved newer records
 * must not revive an older valid-looking record with the same source identity.
 * @param {Projection[]} projections @param {number} now @returns {Projection[]} */
export function currentOfficeProjections(projections, now) {
  /** @type {Map<string, Projection>} */
  const latest = new Map();
  const terminal = (/** @type {Projection} */ p) => ['resolved', 'retired', 'verified', 'accepted'].includes(p.state);
  for (const p of projections) {
    const id = officeProjectionIdentity(p), prior = latest.get(id);
    if (!prior || Date.parse(p.observed_at) > Date.parse(prior.observed_at) ||
      Date.parse(p.observed_at) === Date.parse(prior.observed_at) && terminal(p) && !terminal(prior)) latest.set(id, p);
  }
  /** @type {Map<string, Projection>} */
  const attention = new Map();
  for (const p of [...latest.values()].sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at))) {
    if (p.source_ref.kind === 'attention' && !attention.has(attentionIdentity(p))) attention.set(attentionIdentity(p), p);
  }
  const actionable = (/** @type {Projection} */ p) => p.source_ref.kind === 'attention' && ['waiting', 'blocked', 'ready', 'proposed', 'failed'].includes(p.state);
  const rank = (/** @type {Projection} */ p) => actionable(p) ? 0 : p.source_ref.kind === 'outcome' ? 1 : p.source_ref.kind === 'run' ? 2 : 3;
  return [...latest.values()].filter(p => effectiveOfficeFreshness(p, now) === 'fresh' && p.state !== 'retired' &&
    (p.source_ref.kind !== 'attention' || actionable(p) && attention.get(attentionIdentity(p)) === p))
    .sort((a, b) => rank(a) - rank(b) || Date.parse(b.observed_at) - Date.parse(a.observed_at));
}
