import { widgetDefinition } from '../shared/business-widgets.mjs';
import { FinanceReader } from './finance.mjs';

const type = 'cash-position';
const { sourceRequirement, metric } = widgetDefinition(type);
const oldest = (accounts, key) => new Date(Math.min(...accounts.map(a => Date.parse(a[key])))).toISOString();

function cash(snapshot) {
  const { accounts, complete, availableCents, currency } = snapshot;
  if (!complete) {
    const states = accounts.map(a => a.state);
    if (states.includes('revoked')) return { state: 'not-connected' };
    if (states.includes('stale')) return { state: 'stale' };
    if (states.some(s => ['login_pause', 'owner_verification_required'].includes(s))) return { state: 'waiting' };
    return { state: 'error' };
  }
  const value = availableCents / 100;
  if (Math.round(value * 100) !== availableCents) return { state: 'error' };
  return { state: 'current', currency, value, meaning: metric.meaning, capability: sourceRequirement.capability,
    observedAt: oldest(accounts, 'observedAt'), verifiedAt: oldest(accounts, 'verifiedAt'),
    evidence: accounts.map(a => ({ kind: sourceRequirement.kind, label: 'Verified bank observation', reference: a.proofRef })) };
}

// For a protected installation-wide card only. Never resolve actor or accounts from widget input.
export function createFinanceCashSource({ sourceId, optionId, ...binding }) {
  const { installationId, businessId, actor, revision, accounts } = binding;
  if (![sourceId, optionId].every(v => typeof v === 'string' && v.trim()) || !Array.isArray(accounts) ||
      accounts.length > 8 || accounts.some(a => a.maxAgeSeconds * 1000 > sourceRequirement.maxAgeMs))
    throw new Error('Invalid cash card scope, evidence count or freshness limit');
  const reader = new FinanceReader(binding);
  return { sourceId, optionId, cardTypes: [type], cacheable: false,
    async readSnapshot(request) {
      if (request.installationId !== installationId || request.sourceId !== sourceId || request.optionId !== optionId ||
          !Array.isArray(request.typeIds) || request.typeIds.length !== 1 || request.typeIds[0] !== type)
        throw new Error('Unassigned cash source');
      const result = await reader.snapshot({ installationId, businessId, actor, revision }, { signal: request.signal });
      return { installationId, sourceId, optionId, sources: { [type]: cash(result) }, instances: {} };
    }
  };
}
