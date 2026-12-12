# Optional calendar coverage in the existing recovery watch

`createCalendarRecoveryFunction` is an explicit host-injected function for the
existing `createPortalOperatorRecovery` registry. It installs no clock, provider,
filesystem path, account, actor, credential, effect or agent. It only projects a
protected calendar cache's saved read-path status. Its label is deliberately not
a promise of a fresh provider check.

## Binding and cache contract

The host supplies `installationId`, `sourceId`, `optionId`, `assignedActor`,
`expectedCacheBinding` and a protected `readCache()` callback. The actor must retain an existing approved installation role. The source and
option must match the protected canonical calendar-reader binding; this function
does not require inventing a widget type or a booking record.
The canonical calendar reader owns its cache and the exact binding digest:

`SHA256(JSON.stringify({installationId,sourceId,timeZone,windowDays,maxEvents,approvedLinkOrigins}))`.

The persisted envelope is `{binding,snapshot,failure?,retryAt?}`. Snapshot is null
or `portal-calendar-cache.v1` with the exact installation/source, original
`checkedAt`, read-window bounds, timezone, bounded normalized events and
`hasMore`. A real failed read persists `failure:true` plus `retryAt`; neither an
older date nor the lack of a UI reader is a recorded failure. The host must use
its existing regular-file, owner/mode, bounded-read and binding checks; this
module grants no arbitrary-path read ability. Event contents never appear in
the returned proof or its public observation.

| Saved evidence | Recovery proof | Meaning |
| --- | --- | --- |
| Valid original read, any age, no recorded failure | pass | Saved read-path metadata checked; original source date retained, provider freshness explicitly not checked |
| No saved read | waiting | Never checked, not an empty provider result or an outage |
| Actual failure, future retry time | waiting | Keep its real cooldown; do not retry or dispatch repair early |
| Actual failure due | fail unless independently recovered | Eligible for the existing retained-owner route |
| Binding/identity/shape mismatch | fail | Host must reconcile the actual source binding; do not try another tenant |
| Cache read cannot be established | unknown | Exact cache custody check unconfirmed; not a claimed provider outage |

Older valid cache proofs do not create incidents just because the page is closed
or its UI freshness period elapsed. Never-checked uses the existing waiting
state; it is not relabelled as healthy or failed. Generic recovery currently
persists waiting status under its existing source-option incident identity, but
does not dispatch the assigned agent while the due time is future.

## Optional canonical retry

`retryCanonicalRead`, when explicitly registered, may call only the already
bound canonical calendar read operation with a host-selected authorized read
actor. It is invoked only after a persisted actual failure is due. It must honor
the existing reader's backoff, actor rules and bounded executor deadline. Its
return value is ignored: the probe independently re-reads the protected saved
cache before reporting recovery. This is not a second provider client or poller.
Omit it when the host cannot invoke that exact canonical operation safely; the
existing retained operator then owns investigation after the due failure.

## Installation boundary

The generic registry supports the function through its existing `functions`
array, executor, incident journal, actor-scoped `recovery.tick`, retained-agent
callbacks and fair bounded watch. Do not add another schedule or worker. Do not
enable both direct connection dispatch and recovery adoption for the same pair.

An installation with a fixed private child-process probe registry must explicitly
review an additive calendar binding and fixed function admission in its host and
probe module. It cannot gain this capability merely by adding an unknown JSON
key. Preserve its existing installation digest, owner-only file checks, original
retained session, finite child deadline and strict callback boundary. The private
source/option must match the approved canonical reader before registering coverage. The host may keep the
read-only child probe cache-only and leave canonical retries to the existing
retained operator rather than grant that child a new network path.

This source change does not alter or activate any private host binding. Activation
needs explicit composition plus existing-watch readback showing the third
function and real cache-failure/recovery evidence. Source tests are not proof of
installed self-healing or a calendar business outcome.
