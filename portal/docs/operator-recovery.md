# Registered operator recovery

This is an independent product-source capability, not proof that any customer function has been repaired. No provider, model, scheduler, clock, live installation or customer action is built into this module. The assigned operating partner owns technical investigation; the owner is not given setup homework. A personal sign-in exception appears only after a trusted check/admission supplies its verified exception reference.

## One incident, deterministic checks first

`createPortalOperatorRecovery` reuses `portal_connection_operator_requests` as the single active source/option incident identity. It adds linked private state, original action receipts, deterministic effect runs and append-only audit tables. It does not create a second connection worker. Register only intended existing capabilities, one function per approved source/option. A composite function can check multiple required parts. Labels are business-safe; actors, source options, capability versions and callbacks are protected host bindings, never browser choices.

The order is a fresh registered original-function check, a registered `safe-deterministic` repair only after an actual failed proof, and a separate fresh verification of that same function. A successful repair receipt, running process, queued agent, HTTP200 or successful transport is not a passing business function. Verification rejects a foreign scope, old date or the same proof ID used before the repair. Missing/unconfirmed checks do not authorize repair. A fresh original check can prove an untouched function recovered; its proof remains recorded separately from effect receipts.

Each effect has an immutable installation/function/incident/effect identity and original run ID. It is persisted before execution. Uncertain runs survive restart and cannot be re-run. A registered reconciliation callback inspects only that original effect. An actual `not-started` proof permits the same original to be attempted safely; applied/no-change effects go back to independent verification, never repeated repair. Changing a protected actor/effect binding cannot acquire an older unresolved run's authority. The original stays blocked until its correct binding/reconciliation is restored.

The registered check returns `{installationId,functionId,sourceId,optionId,status,checkedAt,proofId,reasonCode,retryAt?,blocker?}`. Status is pass/fail/waiting/blocked/unknown. Proofs must come from actual source checks; inventing a new UUID is not a replacement for source evidence. Blockers are external, human-auth or history-unrecoverable, each with a real opaque evidence reference. Missing historical evidence stays unknown/blocked; no model invents it or gets repeatedly awakened to recreate it.

A repair/reconcile returns the same scope plus `{runId,effectId,outcome,receiptId,retryAt?,blocker?}`. Outcome is applied/no-change/not-started/uncertain/blocked. This is execution evidence only, not source verification. Registered callbacks must already have exact authorized scope and must not send/replay customer messages, create bookings, make financial changes, replace credentials or expand authority. The product cannot establish that arbitrary host callback code is safe; registration is the deployer's explicit reviewed boundary.

## Existing-watch tick, not another monitor

The module requires an injected `invoke(callback,input,{timeoutMs})` from the existing bounded executor. The host must actually enforce its deadline and reconcile unknown effects; this module does not create a new timeout or monitoring timer. Inputs use fixed registry scope. A persisted lease and minimum30-second admission survive concurrent process instances and restart. Native future retry times take precedence; backoff is bounded. A bounded `tick()` chooses the least recently attempted intended functions first, so one unresolved entry cannot starve the registry. It installs no schedule and should be called only by the existing watch/self-heal route.

When deterministic repair is unavailable or does not prove recovery, `notifyAssigned` may admit the SAME assigned retained operating partner. Acceptance/working is displayed only from an actual acknowledgement. Unknown admission is fenced until `reconcileAdmission` inspects its original. `remindAssigned`, when configured, targets the actual retained reference with a distinct durable reminder identity; it must use supported follow-through, not create another agent. Reminders are due-based (minimum5minutes), coalesced, backed off and suppressed for terminal blockers. Without a registered reminder route, no duplicate initial dispatch is substituted. A verified not-started admission may retry its same original identity.

## API, CLI and optional WebMCP

Mount `portalOperatorRecoveryHttp` before other settings handlers on exactly `/api/chat/portal-settings?section=recovery` using the existing authenticated actor/origin bridge. GET is inspect-only and calls no functions, repairs or agents; `&requestId=ORIGINAL` checks the same actor/installation admission receipt. POST is exactly `{operation,functionId,expectedRevision,requestId}` with operation check/repair/reconcile. No code, paths, roots, credentials, actor or outcome fields are accepted.

Admission is atomic with CAS and canonical hash `{operation,functionId,expectedRevision}`. The exact same original returns its original applied revision plus the current view; altered originals reject. A confirmed receipt proves admission, not recovery. The separate function result says what really passed. Existing SDK/CLI private intent journals and optional WebMCP use `recovery.read`, `recovery.request.read`, `recovery.check`, `recovery.repair`, `recovery.reconcile` and operator-only `recovery.tick`. Technical mutations require the existing explicit technical client scope AND server actor authority. The ordinary inspect view uses plain business status. Only the assigned operator or configured technical audience receives source/proof/run/audit details. A reader cannot request execution.

The existing CLI uses its existing fixed settings endpoint and protected config; no new credential/header family is added. Recovery-specific429 is a definite pre-admission refusal only after independent original receipt absence; it does not become a blind retry. The existing watch can resume due work later.

## Exact integration needed

1. Construct recovery with the same SQLite connection/installation identity as Connections, reviewed registered functions, existing bounded executor and actual retained-agent admission/reconciliation/reminder adapters. Do not copy customer state or guess bindings.
2. Pass `recovery.onNeedsOperator` INSTEAD OF a second direct connection dispatcher. The adapter adopts the existing original incident. Do not run both initial dispatch paths.
3. Pass `recovery.canResolveConnection` as the optional `canResolveOperator` argument of `createPortalConnectionRuntime` (and store). Registered failed/active/stale recovery cannot be closed by a weaker connected-transport check. Unregistered legacy connections keep their prior semantics. Request/receipt formats are unchanged.
4. Mount the protected HTTP section, add the recovery revision to the existing shared feed and call `tick()` from the existing watch/self-heal. No new recurring jobs or browser per-card polls.
5. Show owner-safe function results and retained limitations separately from operator-only technical proof. Bind any business row to a function explicitly; never infer ownership from a display name.
6. Verify the actual original functions and host executor/admission paths on the intended installation before claiming active self-healing. This source branch does not mount or activate them.

The existing `portal-operator-dispatch` is only an initial admission adapter. A host still needs real original-run lookup and same-retained-session reminder callbacks; neither is fabricated here. The independent core service now mounts recovery only when explicit `operatorRecovery` callbacks are injected. It still has no default registry, executor or watch schedule. Without those bindings the product does not promise that all technical checks or repairs work.

## Offline tests

The ordinary product suite imports the recovery tests. They cover independent-probe truth, failed verification, restart/uncertainty, concurrency leases, same original effect, terminal blockers, capability additions, Retry-After/backoff, fair bounded ticks, shared connection incident adoption/resolve guard, CAS/atomic rollback, two installations, owner/operator views, denial logging and typed API/CLI/WebMCP parity. All use synthetic in-memory sources/private temporary fixtures. They are not evidence of real customer delivery or restored infrastructure.

## Generic core composition and existing-watch entry

`startCoreService` and `createPortalCoreRuntime` accept a top-level `operatorRecovery` object containing the registered `functions`, bounded `invoke`, optional same-agent callbacks/technical audience and bounded limits. It is not part of JSON `coreOptions`; JSON cannot register executable callbacks, override installation/owners, or add actors. Every assigned/technical actor must already be declared in the installation's existing access/agent/connection/network/prediction bindings. Core exposes `recovery` and `recoveryHttp`, mounts the exact protected section before CMS and adds its metadata revision to the existing common event stream. Stream ticks do not invoke checks/providers. Connection-only operators can receive their authorized recovery updates without gaining business/board source access.

Registered source/option pairs go through recovery adoption instead of direct dispatch; a matching Connection/Recovery assignment must agree. Approved connections not registered for a deterministic function retain exactly one existing assigned-agent route (there is no registered repair to run for them), rather than silently losing their previous integration. No incident goes through both dispatch paths. Registered recovery functions also install the original-function resolution guard.

The existing watch can call the same API/CLI/WebMCP `recovery.tick` with `{expectedRevision,requestId}`. It is operator-only: the authenticated actor must actually own at least one registered assignment. It iterates only that actor's assigned due functions, never all tenants/actors or a browser-supplied subset. Admission, original hash and per-operator batch lease commit atomically; a checked original never runs again. A second new reference cannot replace a still-running batch. A bounded `watch` receipt exposes admitted/finished/uncertain, its original times, `bounded:true` and the maximum function count. Finished means that bounded watch completed, not that every function is healthy or all registry entries were inspected. Per-function source/effect evidence remains authoritative. Old healthy results become needs-checking after their registered evidence age; inspecting metadata does not refresh a proof.

Example existing-watch client (use the already protected client configuration and a retained exact input):

```sh
node packages/agent-setup/portal-control.mjs recovery.read --config /private/core-client.json
node packages/agent-setup/portal-control.mjs recovery.tick --config /private/core-client.json --input /private/watch-original.json
```

The host must add that invocation to its existing watch, not create another schedule/process. Real registered functions, actual bounded deadlines and same-retained-agent admission/reconciliation are still deployment bindings—not supplied by this source feature. The loopback composition tests prove HTTP/CLI/SSE and scoped synthetic recovery, not a native installation repair.
