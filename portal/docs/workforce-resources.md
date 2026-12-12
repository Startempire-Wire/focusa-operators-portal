# Worker capacity and admission

`workforce.resources.read` is a read-only operation over the existing authenticated workforce endpoint (`GET /api/chat/workforce?operation=resources`). API, CLI and WebMCP use the same operation. The installation provides the approved native sampler and existing dispatch-capacity reader; the product does not default to a customer, disk path, worker source or credential.

The scoped `portal-workforce.v1` result has `kind: resources` and a `resources` DTO:

- `state`, `checkedAt`
- `cpu: {usagePercent, cores}`
- `memory: {usedBytes, totalBytes, availableBytes}`
- `disk: {usedBytes, totalBytes}`
- `workers: {active, limit, available}`
- `admission: {allowed, reason}`

CPU percentage is calculated from actual counter deltas, not load average. Sampling happens only on requests; overlapping requests share the same sample and a short cache. Linux cgroup-v2 quota/memory limits are considered when present. Missing information stays null and prevents a new launch. No host identifiers, filesystem paths, process lists, tokens or raw telemetry are returned.

The native resource reader defaults to a 95% CPU ceiling, 512 MiB memory reserve and 256 MiB available-disk reserve. These adapter options are explicit conservative safety thresholds, not proof of a pre-existing business policy. Worker capacity must come from the existing dispatcher admission owner, not a second registry or reservation. Final dispatch retains its own atomic capacity check.

Before a new assignment, the service first checks its immutable original. An existing original is reconciled even when capacity is full; it is never resent. Otherwise resource preflight can return `kind: admission-denied`, `requestId`, `reason` and the denied resource snapshot. The shared operation reports `state: not-started`; no worker or original intent is created by that denial. An uncertain transmission remains a separate state and is not retried.

The existing authenticated portal SSE owner's tick emits a resource-specific `workforce-capacity` event, throttled to at least five seconds between reads (approximately six seconds with the existing two-second tick). It uses the same scoped validated resource envelope and existing native sampler cache. Resource-only updates do not emit global business-change events or re-read provider/business sources. A closed stream stops resource reads, and a denied workforce audience receives no metrics. No new timer, scheduler or per-card polling loop is created; existing workers are not stopped, restarted or resized.

Focused verification: `node --test tests/workforce-resources.test.mjs server/workforce-service.test.mjs tests/workforce-resource-events.test.mjs`.
