# 01 · Operators Portal — standalone and portable connectors

**Product specification · v1.0 draft for review**

**Source:** `portal/docs/01-operators-portal-portable-connectors.md`

**Scope:** Operators Portal product source, not a customer installation. This document specifies required behavior; it does not claim delivery or grant provider access.

## 1. Product decision

**A business owner can operate their approved connections with the Operators Portal alone.** They do not need a Wirebot installation, the W.I.N.S. scoreboard, OpenClaw or a running Master Loop. They can connect an account, see when its data was last verified, use it in business reports, recover from failures and disconnect it. Scheduled work continues with the browser closed and the owner's laptop asleep.

The Portal borrows the Master Loop's distinction between **observing a fact, taking an action and verifying its outcome**. It does not embed the entire Master Loop. Wirebot adds coordination across the owner's authorized businesses, commitments and goals. It does not unlock basic connector reliability.

**The release test:** remove all Wirebot services, packages, credentials and network routes. The Portal must still complete the finance pilot in §7. A missing bank grant must be reported as a missing bank grant, never as a missing Wirebot installation.

## 2. Deployment profiles

| Responsibility | Operators Portal only | Portal with Wirebot |
|---|---|---|
| Account selection, consent and revocation | Portal's protected installation bindings and provider authorization | Same bindings; Wirebot receives only explicitly delegated capabilities |
| Collection, normalization and reconciliation | Portal installation's assigned adapters and existing job runner | Same by default; no second collector |
| Freshness, recovery and proof | Portal connection checks, existing watch and registered recovery | Same proof; Master Loop may observe gaps and coordinate follow-through |
| Business records and reports | Domain records and Portal projections | Same records; W.I.N.S. may consume authorized observations |
| If Wirebot is absent or offline | Normal operation | Portal-owned jobs continue; remote coordination is shown as unavailable |

“Portal only” includes its server, protected storage, installation-assigned execution and the transports needed by each enabled provider. It does not mean a browser tab acts as a scheduler. If a runner is absent, label recurring sync **not configured**; manual access does not qualify it. Preserve existing Focusa governance requirements for operations that use them.

These are capability profiles, not pricing tiers. A customer may stay Portal-only indefinitely. No automatic upgrade, enrollment, background service installation or grant expansion follows from choosing a profile.

## 3. What a connector is

A **connector** is one versioned provider implementation that translates an authorized external service into typed business facts. A **connection** is one owner's authorized account for that service. A **binding** limits which resources, businesses, actors and operations may use that connection. A **projection** is a view of those facts, not another source of truth.

Example: one Google Drive connection can expose two explicitly assigned folders to two businesses. That requires two resource bindings, not two copies of a credential. A second Drive account requires a separate connection. Neither connection grants Gmail access.

### Existing owners to extend

Paths below are relative to `portal/`. These are integration points, not claims that the new capabilities already exist.

| Existing owner | Required use |
|---|---|
| `server/portal-connections.mjs` (`PortalConnections`) | Keep the approved catalog, selections, status, permissions and connection incident identity here. No parallel registry. |
| `server/portal-connection-runtime.mjs` | Compose one reviewed adapter per approved source/option pair. Validate supported cards. Keep `readSnapshot` a bounded read, never a trigger for a write or interactive sign-in. |
| `server/portable-business-sources.mjs`, `business-source-bindings.mjs`, `business-source-normalizers.mjs` | Reuse the assigned source readers, binding checks and shared normalization. Extend domain logic once, not per card or provider. |
| `server/source-owner-adapters.mjs` and `docs/adapter-contracts.md` | Preserve explicit `readSheet` and `businessSnapshotReader` boundaries. Neither grants write access. Reject foreign responses; never try another customer's reader. |
| `server/portal-operator-recovery.mjs` and `docs/operator-recovery.md` | Reuse the original incident, bounded executor, recovery receipts and independent recheck. Job inventory is not a scheduler. |

Follow `MODULES.md`: separate business logic, host ports and presentation. Keep one upstream source for portable logic. Transfer reviewed, versioned modules and conformance examples with each product's release; adapt the host and UI. No live dependency on another repository, customer-specific fork or second set of finance formulas. A Go consumer must pass the same contract examples; it need not import the Portal runtime.

## 4. Connection and evidence contract

The following requirements extend existing contracts. They are not new public endpoints or a mandate for a base class.

1. **Declare capabilities.** Each adapter declares service and contract version, supported resources and operations, authentication method, required permissions, freshness policy, timeout, retry limits, failure reasons, verification method and revocation behavior. Unsupported operations are unavailable, not silently simulated. A catalog entry is not a working connection.
2. **Bind identity.** Within one installation/tenant, identify the connection by authenticated owner, provider service and verified external account ID. Reconnect the same account in place; preserve history. Never replace a sibling account. If identity cannot be established, stop for reconciliation. A display name, email or matching amount is not identity.
3. **Enforce scope before access and on return.** Resolve actor, business, resource, account, operation and grant from protected server bindings. Limit reads, caches, pending requests, checkpoints and receipts to that scope and binding revision. Reject mismatches and late results from revoked or superseded bindings. Never accept credentials, paths, executable code, proof or identity overrides from a card.
4. **Separate permissions.** Reading records, writing a projection, sending a message and initiating a financial transaction are distinct capabilities. The finance pilot permits no bank mutations. Communications access cannot be used to collect authentication codes. Keep secrets, private records and session material out of portable configuration, logs and general activity views.
5. **Return qualified facts.** Retain the bound source and resource, stable record identity or evidence reference, original effective date, observation time, verification time, covered interval, completeness and reason for any gap. Track attempt, calculation and publication times separately. Only a genuine source observation can advance freshness. A confirmed empty interval is different from a failed read.
6. **Expose one operation consistently.** UI, authenticated API, CLI and supported WebMCP controls invoke the same permission checks and operation owner. A human and an authorized agent must see the same outcome, subject to redaction. No UI-only repair or agent-only authority shortcut.

## 5. Execution and recovery

**On demand by default.** An authorized owner can use **Connections → Available cash → Refresh now** without a schedule. The authenticated `connections.refresh-cash` control accepts the selected `sourceId`, `optionId` and an original `requestId`; the server chooses the accounts. Equivalent HTTP: POST `/api/chat/portal-settings?section=connections` with those fields plus `operation: 'refresh-cash'`. After an uncertain response use `connections.refresh-cash.read` (HTTP operation `refresh-cash-receipt`) with the original three fields. This checks only the assigned manual receipts. `completed` means a read previously succeeded, not that its balance remains current. `not_found` is not proof of a failed submission. Do not replay automatically. A duplicate is not a new observation. Viewing the board or checking connection health must never start acquisition. Only enable recurring collection when requested; the button never changes a schedule.

**One assigned runner per connection/resource/operation.** Manual and optional scheduled triggers use the same admission path. Persist the original request identity, binding revision, bounded lease and last verified checkpoint. Coalesce duplicate triggers. Reject stale workers before committing effects. Give each account an independent deadline and retry policy so one outage cannot block another account.

The normal path is **read → validate → normalize → reconcile → commit → verify destination → publish qualified result**. Do not advance a destination checkpoint before readback. A verified source read can remain valid while a downstream sheet is out of date. Report those states separately.

| Condition | Required behavior |
|---|---|
| Temporary outage or rate limit | Preserve last verified facts with their age. Honor provider retry instructions and bounded backoff. |
| Private sign-in required | Pause affected sign-in attempts. Offer one protected owner handoff. Resume only after an authorized session and a fresh check of the original function. |
| Partial or stale evidence | Show the known portion and missing coverage. Suppress dependent totals. Never manufacture zero or refresh dates. |
| Destination write outcome uncertain | Reconcile the original operation against the destination before any retry. Do not append blindly. |
| Revoked or wrong scope | Stop new access, fence in-flight work, invalidate affected caches and enforce retention rules. No automatic reauthorization. |

Use one existing recovery incident: check the original function, perform only a registered safe repair, then obtain new proof from that function. A queued agent, healthy process or successful login is not recovery. Route unresolved technical work to the assigned operator when available; otherwise show the unresolved incident honestly. Reserve owner interruptions for a decision or verification only the owner can provide.

## 6. Adding or removing Wirebot

**Default upgrade: add an observer, not a writer.** Map verified identities explicitly, negotiate supported versions and offer only approved, minimal observations. The Master Loop can watch freshness and follow up on a failure. It cannot infer consent, acquire bank credentials or treat an observation as a completed business outcome. Do not depend on unfinished Master Loop features for Portal acceptance.

If execution ownership must move, require a separate approved handoff: inventory bindings and unresolved effects → verify destination grants → compare read-only results → pause and fence the old writer → reconcile outstanding effects → transfer the verified checkpoint → enable one new writer → verify the next run. Stop on ambiguity; never copy credentials as migration data. Reauthorization may be required.

For rollback, fence the new writer first, reconcile its last effects, then restore the previous binding and verified checkpoint. Removing observer access alone must not disrupt Portal collection. Preserve authorized history and audit references through either transition.

## 7. First acceptance case: finance

Novo and DoorDash Crimson are pilot examples, not product defaults. Bind each independently. A balance-only source must not be counted as transaction coverage.

- Validate entity, account, currency, balance type, as-of date, original transaction dates, reporting window and completeness. Use exact monetary units. Suppress combined balances, forecasts and derived metrics unless all required inputs are compatible and current.
- Banks own their source observations. One canonical bookkeeping ledger owns accepted entries and classifications. Portal reports and the authorized Google Sheets view derive from that ledger. Drive identifies the approved destination; it is not a second ledger.
- Prefer provider transaction IDs scoped to the account. Otherwise preserve export provenance and repeated occurrences. Compare overlapping exports by occurrence count; hold ambiguous matches for review. Never collapse legitimate identical charges or invent classifications.
- Before an authorized sheet change, verify destination identity, revision, headers and affected rows. Preserve independent edits and a recoverable before-image. Apply only verified differences. If concurrent changes cannot be safely excluded, stop the write. Read back rows, counts and exact totals; replay must produce zero additions.

**Example:** if Novo is current and Crimson requires sign-in, show Novo with its observation time, Crimson's unavailable status and no combined balance. Continue Novo collection. Do not label the books current merely because the Portal republished them.

## 8. Release gates

| Gate | Evidence required to pass |
|---|---|
| Standalone operation | Clean Portal-only installation, no Wirebot route or credential and no scheduled task. Two independent on-demand reads per enabled pilot source with distinct fresh evidence. If scheduling is enabled, verify two consecutive scheduled reads with the browser closed separately. A skip or cached replay does not count. |
| Isolation | Two tenants, two accounts at one provider and one account serving two businesses. Verify correct reconnect, denied cross-scope access, cache isolation and revocation during a run. |
| Resilience | Exercise duplicate triggers, restart, timeout, partial pages, owner verification and uncertain writes. Verify bounded recovery, one effective writer and uninterrupted healthy accounts. |
| Financial correctness | Independently compare source, ledger and destination for covered records and totals. Preserve repeated charges, detect a concurrent edit, prove zero-addition replay and suppress unsupported calculations. |
| Portability | Run the same contract examples on supported hosts. Reject incompatible versions. Add and remove a Wirebot observer without changing records, grants or job count. Rehearse any claimed writer transfer and rollback. |
| Operator experience | Verify authenticated control parity, redaction and desktop/phone behavior for fresh, stale, partial, paused and recovered states. Show what was verified, what is missing and who acts next. |

Record source tests, installed configuration, actual source reads, destination readback and operator acceptance separately. Use redacted evidence references. Passing a fixture is not a live connection. Do not declare recurring sync complete until it has run unattended and the receiving system agrees.

## Source implementation and test boundary

- `server/finance_collection.py` accepts normalized, protected browser observations. `novo_readiness` requires a bounded session inspector, the exact assigned session/actor and the host's initial-origin predicate; only the expected credential-form challenge is ready. `crimson_document` requires authenticated, account-bound evidence with one explicitly labelled available-balance element and a source timestamp. Neither helper opens a session, submits credentials, or installs anything. An assigned host must map real session fields, enforce the transport deadline, honor private owner handoff and close owned sessions.
- `server/finance.mjs` reads one verified envelope per account. `read(binding, signal)` must supply matching installation, business, actor, revision, provider, account reference and USD currency **from protected evidence**, plus `lastAttempt`, `verifiedAt`, an opaque unique `proofRef`, `balanceKind: 'available'` and the provider document. Do not attach expected identifiers to unknown data. Novo uses `sources.Novo` and `source_coverage.states.Novo`; Crimson requires `observed_at`, not `computed_at`. `authorized(binding)` must synchronously recheck current grants. Cancellation must stop the underlying read. Success cannot be inferred from a zero exit code.
- `server/finance-runner.mjs` exports `createFinanceRunner({db, binding, acquire, canCollect})`. Use a private SQLite database shared by all readers and the single assigned runner. Register `runner.run({requestId, trigger: 'scheduled' | 'manual', signal})` with the existing host, not a web page. The protected host must authorize the trigger, enforce one active binding revision, provide a unique durable request ID per occurrence, and stop the transport on cancellation. `canCollect` is separate from the `binding.authorized` read grant. The collector must return a new, independently attributed observation with source time at or after admission. The runner stores qualified observations and receipts only, never an export or transaction ledger. Expired leases fence late results. The streak is a diagnostic, not scheduler installation proof. A read-only instance without `acquire` reports `configured: false`.
- `collect_observation` in `server/finance_collection.py` inspects an existing owned session and requires authenticated account evidence. It never fetches a password, retries a login, or handles verification codes. The host must supply the approved browser transport, inspect/capture functions and grants; temporary sessions are not persistent authorization. Never infer identity from a page heading or a dollar amount.
- Pass `financeBinding: runner.boardBinding` directly to `startCoreService` or `createChatServer`, outside JSON configuration. Register the matching `sourceId`/`optionId` for `cash-position` under `coreOptions.connections` (or the host's equivalent). Include exactly the full board audience and assigned cash agent in `readActors`. New boards include the card; saved layouts are not rewritten. Use `runner.position({obligationsCents})` only in an authorized finance view. Display null as unavailable, never coerce it to zero; `coveragePercent` is a decimal percentage, not a score. Keep source dates and unavailable states visible. The host remains responsible for deployment and the Study UI.
- `server/finance-cash-source.mjs` implements the `cash-position` option for the existing connection runtime. Register only for an installation where all board readers may view that business's aggregate; the board is not an actor-specific authorization boundary. The card supports one to eight independent proof references. The adapter opts out of cached reads to recheck grants. No default source or customer activation is included.
- `server/finance_reconciliation.py` verifies one complete, evidence-bound export against the same ledger window. `server/finance_sheet_plan.py` compares the bound sheet before planning RAW additions. The destination is the protected installation, business, account, spreadsheet and tab tuple. `check_current` is a precondition, **not** atomic write protection. `sync_master` defaults to planning. An approved receiver must provide a complete read, a verified backup and an atomic `append_if_unchanged` operation that checks the revision at the write boundary. Ordinary Sheets append alone does not meet that contract. The module verifies the destination after an acknowledgment or timeout, without resending. No Google credential or live write transport is included.

From `portal/`, offline: `node --test tests/finance.test.mjs tests/operator-recovery-composition.test.mjs tests/standalone-service.test.mjs` and `python3 -B -m unittest discover -s tests -p 'finance_*_test.py'`. These tests cover portable boundaries, not live sign-in, scheduling, a deployed UI or a successful bank sync.

## Reference points

- Operators Portal: `MODULES.md`, `portal/docs/adapter-contracts.md`, `portal/docs/operator-recovery.md` and `portal/docs/portal-faithful-implementation-tasks-20261126.md` (T05–T07, T16, T18).
- Wirebot Core: `docs/16-wirebot-connector-catalog-life-signal-coverage-roadmap.md` §§4–5 and `cmd/scoreboard/master_loop_sources.go` at `b7f0a075c4`. Design references, not runtime dependencies.
- SOVOS: `docs/agent-os-golden-path/09-composable-ai-workforce-catalogue-and-client-assignment-matrix.md` at `a058785763ea`. Deployment roles are distinct from grants.
