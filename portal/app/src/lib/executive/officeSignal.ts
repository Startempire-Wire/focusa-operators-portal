// Read-only views of server/office-source.mjs and office-history-source.mjs.
import { currentOfficeProjections, effectiveOfficeFreshness } from '../../../../shared/office-current.mjs';
export type SourceRef = { domain: string; environment: string; tenant: string; kind: string; id: string };
export type Projection = {
  schema: string; source_ref: SourceRef; source_revision: string; producer: string;
  producer_version: string; observed_at: string; expires_at: string;
  freshness: 'fresh' | 'stale' | 'unknown' | 'unavailable'; correlation_id: string;
  state: 'proposed' | 'pilot' | 'enabled' | 'paused' | 'blocked' | 'retired' | 'ready' | 'running' | 'waiting' | 'failed' | 'verified' | 'accepted' | 'resolved' | 'unknown';
  summary: string; related_refs: SourceRef[]; capabilities: { read: boolean; request_schedule_pause: boolean };
};
export type OfficeSnapshot = { available: boolean; exportedAt: string | null; revision: string | null; stale: boolean; partial: boolean; projections: Projection[]; auditProjections?: Array<{ projection: Projection; publishedFreshness: Projection['freshness'] }> };
export type BriefingEntry = { revision: string; observedAt: string; projections: Projection[]; publishedFreshness?: Array<{ source_ref: SourceRef; source_revision: string; freshness: Projection['freshness'] }> };
export type OfficeHistory = { available: boolean; updatedAt: string | null; retentionDays: number | null; entries: BriefingEntry[] };
export type ExecutiveContext = {
  checkedAt: string; office: OfficeSnapshot; officeBriefings?: OfficeHistory;
  source: { available: boolean; exportedAt: string | null; revision: string | null; stale: boolean;
    issues: Array<{ id: string; title: string; status: string; priority: number | null; assignee: string | null; updatedAt: string | null }>;
    services: Array<{ name: string; responding: boolean; checkedAt: string }> };
};
export type Freshness = 'fresh' | 'stale' | 'unknown' | 'unavailable' | 'future';
export function projectionFreshness(p: Projection, now: number): Freshness {
  return effectiveOfficeFreshness(p, now);
}
export function projectionSignal(p: Projection, now: number) {
  const freshness = projectionFreshness(p, now), current = freshness === 'fresh';
  const completed = p.state === 'verified' || p.state === 'accepted';
  return {
    projection: p, freshness, state: p.state,
    // Expired attention stays in evidence, never in the current decision queue.
    needsYou: current && p.source_ref.kind === 'attention' && ['waiting', 'blocked', 'ready', 'proposed', 'failed'].includes(p.state),
    unresolvedAttention: p.source_ref.kind === 'attention' && !['resolved', 'retired', 'verified', 'accepted'].includes(p.state),
    outcome: ['outcome', 'run'].includes(p.source_ref.kind) && completed,
    handled: p.source_ref.kind === 'assignment' && completed && current,
    completedAtObservation: p.source_ref.kind === 'assignment' && completed,
    handling: p.source_ref.kind === 'assignment' && ['ready', 'running', 'enabled'].includes(p.state) && current,
    blocker: ['failed', 'blocked', 'paused'].includes(p.state)
  };
}
export function officeSignal(office: OfficeSnapshot, now: number) {
  const exported = Date.parse(office.exportedAt ?? '');
  const freshness: Freshness = !office.available ? 'unavailable' : !Number.isFinite(exported) ? 'unknown' : exported > now ? 'future' : office.stale || now - exported > 600_000 ? 'stale' : 'fresh';
  const evidence = office.auditProjections?.map(item => item.projection) ?? office.projections;
  // Keep raw evidence signals for uncertainty/transition baselines; filtered-away
  // expired evidence must not manufacture a recovered notification or all-clear.
  const signals = evidence.map(p => projectionSignal(p, now));
  const currentSignals = (office.available ? currentOfficeProjections(office.projections, now) : []).map(p => projectionSignal(p, now));
  const completeCurrent = office.available && office.partial === false && freshness === 'fresh' && evidence.every(p => projectionFreshness(p, now) === 'fresh' && p.state !== 'unknown');
  return { freshness, partial: office.partial !== false, signals,
    decisions: currentSignals.filter(s => s.needsYou),
    // This means only "no attention in this source", never a business-wide all-clear.
    noAttentionInSource: completeCurrent && !signals.some(s => s.unresolvedAttention),
    outcomes: currentSignals.filter(s => s.outcome), assignments: currentSignals.filter(s => s.projection.source_ref.kind === 'assignment') };
}
export function selectedBriefing(context: ExecutiveContext, revision: string, now: number) {
  const entries = context.officeBriefings?.entries ?? [];
  // Only an explicit history selection may display retained evidence. Never
  // silently replace missing/expired current information with an older briefing.
  const entry = revision ? entries.find(e => e.revision === revision) ?? null : null;
  const projections = entry?.projections ?? (context.office.available ? currentOfficeProjections(context.office.projections, now) : []);
  return { entry, entries, projections, signals: projections.map(p => ({ ...projectionSignal(p, now), ...(entry ? { needsYou: false, handling: false, handled: false } : {}) })),
    available: entry !== null || context.office.available,
    currentSourceAvailable: context.office.available,
    historyAvailable: context.officeBriefings?.available === true };
}
export function sourceIdentity(p: Projection): string {
  return JSON.stringify(['domain', 'environment', 'tenant', 'kind', 'id'].map(k => p.source_ref[k as keyof SourceRef]));
}
export type Delta = { identity: string; kind: 'added' | 'removed' | 'changed'; previous?: Projection; current?: Projection };
export function projectionDeltas(current: Projection[], previous: Projection[] | null, limit = 8) {
  if (previous === null) return { comparable: false, changes: [] as Delta[], total: 0, truncated: false };
  const before = new Map(previous.map(p => [sourceIdentity(p), p])), after = new Map(current.map(p => [sourceIdentity(p), p]));
  const changes: Delta[] = [];
  for (const identity of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const a = before.get(identity), b = after.get(identity);
    if (!a || !b || a.source_revision !== b.source_revision || a.summary !== b.summary || a.state !== b.state)
      changes.push({ identity, kind: !a ? 'added' : !b ? 'removed' : 'changed', previous: a, current: b });
  }
  const bound = Math.max(0, Math.min(20, Number.isFinite(limit) ? Math.floor(limit) : 8));
  return { comparable: true, changes: changes.slice(0, bound), total: changes.length, truncated: changes.length > bound };
}
export function timestampLabel(value: string | null, now: number): string {
  const time = Date.parse(value ?? '');
  if (!Number.isFinite(time)) return 'Observation time unavailable';
  const date = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(time);
  if (time > now) return `Future timestamp: ${date}`;
  const minutes = Math.floor((now - time) / 60_000);
  return `${date} · ${minutes < 1 ? 'less than 1 min ago' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)} days ago`}`;
}
// Poll metadata is not a new briefing. Freshness is evaluated separately against now.
export function contextSignature(c: ExecutiveContext): string {
  const projections = (items: Projection[]) => items.map(p => [sourceIdentity(p), p.source_revision, p.state, p.summary, p.freshness]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return JSON.stringify([c.office.available, c.office.partial, c.office.stale, projections(c.office.projections),
    c.officeBriefings?.available, c.officeBriefings?.entries.map(e => [e.revision, projections(e.projections)]),
    c.source.available, c.source.stale, c.source.revision, c.source.issues, c.source.services.map(s => [s.name, s.responding])]);
}
