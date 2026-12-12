# Dedicated portable core — actual loopback service

This extends the setup kit with a real executable **core API**, not another copy of the current customer's office. The existing `portal-setup.mjs` still generates and verifies an immutable neutral bundle. `core-service.mjs` starts reviewed generic CMS, manifest and portable-source modules plus the **shared `createPortalCoreRuntime` factory** for widgets, optional forecast history, assigned-network metadata and the common live-change feed against a separate private runtime state root. It no longer constructs a parallel board/features backend.

Implemented and tested: two unrelated services can run concurrently, persist their own settings and board revisions, deny cross-business requests, keep separate metadata logs, stop, restart and retain original-request idempotence. Optional protected service composition additionally reuses the same current generic prediction/network/event contracts as the main office. This is stronger than template generation. It is **not** complete cloud provisioning, the full current office, an independently packaged production distribution or a shared-tenant platform. The separately reviewed `frontend-build.mjs` can now produce/pack the clean compiled generic frontend and serve it through this same authenticated loopback boundary; see `FRONTEND_BUILD.md`.

## Prerequisites and identity

- Reviewed repository checkout, with the generic module imports intact. The runnable service imports repository-relative modules; it is not a self-contained copy of the generated bundle. Node must support `node:sqlite` / `DatabaseSync`; acceptance used Node 24.22.1 on Linux. No package installation is required by this service.
- Run the existing `validate`, `plan`, `init` and bundle `doctor` sequence first. Replace the example `.test` identity and synthetic release digest with reviewed business facts. Bundle integrity checks still do not verify a downloaded release signature or image digest.
- Supply the long bridge secret through the existing protected environment mechanism as `PORTAL_CORE_BRIDGE_SECRET`. It must contain 64–512 ASCII letters/digits/underscore/hyphen; use independently generated high-entropy material for each installation. Length alone does not measure entropy. Never put its value in arguments, manifests, logs, source, shell history or chat. The test suite uses freshly generated test-only values, not real credentials.
- Owner/viewer identities come only from the validated bundle. They are explicit installation bindings, not a new external sign-in enrollment. The local bridge authenticates a trusted upstream, not a public user's browser. Never expose its secret to frontend JavaScript.
- The canonical HTTPS origin must exactly match the bundle hostname. Optional `--frontend DIRECTORY --frontend-sha256 REVIEWED_HASH` serves only a matching verified frontend artifact. Every static page/asset remains owner/viewer-and-bridge protected; no separate public file server is started. The listener is **always `127.0.0.1`**, never an arbitrary host or tailnet address. Local HTTP is only the private bridge hop; no public TLS/edge, DNS or remote access is provisioned.
- Use an explicit new state directory with an existing parent, outside the bundle and outside another service's root. It must be private on a POSIX host. Windows ACL provisioning is not implemented; the service refuses to pretend private POSIX state has been verified on Windows.

## Repeatable agent commands

Use the existing approved bounded execution/service-management route. The commands below do not create a service unit, restart policy, timer, monitor or schedule. The bridge environment must already be supplied privately; its value is intentionally absent.

```
node packages/agent-setup/portal-setup.mjs doctor --directory /approved/client-bundle
node packages/agent-setup/core-service.mjs serve --bundle /approved/client-bundle --state-root /approved/client-runtime --origin https://office.client.example --port 0
```

`serve` reports one `core-listening` JSON receipt with the assigned loopback port, installation/bundle identity and boot ID. It stays attached to the process owned by the invoking worker. Record that receipt privately. `--port 0` lets the OS choose an available port; use the actual returned port for subsequent commands.

```
node packages/agent-setup/core-service.mjs doctor --bundle /approved/client-bundle --state-root /approved/client-runtime --origin https://office.client.example --port ACTUAL_PORT --actor ASSIGNED_OWNER
node packages/agent-setup/core-service.mjs stop --bundle /approved/client-bundle --state-root /approved/client-runtime --origin https://office.client.example --port ACTUAL_PORT --actor ASSIGNED_OWNER
```

`doctor` makes real authenticated loopback GET requests to health, settings, board, manifest and generic sources, then the optional prediction/network surfaces only when configured and readable by that actor. It reports out-of-scope versus not-connected separately and preserves the optional prediction-source/network-collection status, so a successful local history read cannot hide an unavailable source; common-event configuration is not a stream test. It matches installation, bundle, canonical origin **and an exact runtime-root fingerprint** before accepting the running process. Its result means `loopback-core-read-checks-passed`; writes, real business outcomes, deployed frontend, external sign-in, off-host restoration and production readiness remain untested. It never turns a disconnected source into a working integration.

`stop` is owner-only, authenticated and same-origin. The returned `stop-request-accepted` is an acknowledgment, **not proof of process exit**. The invoking agent must reconcile the original owned process exit receipt and confirm the loopback socket has closed. Tests verified a real child process exited with code 0 and released its lock. SIGINT/SIGTERM also invoke the same close path. Do not kill or repeatedly stop an uncertain unrelated process.

## API boundary

Every endpoint, including readiness and the legacy manifest URL, requires both `x-portal-bridge-secret` and the explicit `x-portal-actor` from the trusted upstream. Missing/foreign actor or secret is rejected before reaching CMS/board/source readers. No public header/body field selects the installation, state root, account or source binding. No CORS permission or cookie-based fallback is provided. All responses are private/no-store; every write additionally requires the exact configured `Origin`.

Supported endpoints:

| Path | Method | Scope |
| --- | --- | --- |
| `/api/core/health` | GET | Process/core identity, not completed business work |
| `/api/chat/portal-settings` | GET / POST | Existing owner/revision-protected CMS read/publish/restore |
| `/api/chat/portal-manifest`, `/manifest.webmanifest` | GET | Current protected saved name/logo manifest |
| `/api/chat/widget-board` | GET / POST | Existing validated board layout, notes, restore and idempotent request rules |
| `/api/chat/widget-board/events` | GET | Existing bounded authenticated connection-scoped update stream |
| `/api/core/sources` | GET | Generic portable source feed, disconnected by default |
| `/api/chat/predictions` | GET / POST | Optional scoped local history and separately injected approved prediction reader; absent by default |
| `/api/chat/technical/network` | GET | Optional explicit assigned-device view for its own administrative actors only |
| `/api/chat/portal-events` | GET | Shared bounded content-free local-change feed; no provider polling |
| `/api/core/shutdown` | POST | Assigned-owner-only local process close |

Do not publish core control endpoints through a public edge. An eventual edge integration must authenticate end users, resolve actor membership server-side, strip caller-supplied bridge headers, set its private bridge headers and narrowly route permitted APIs. The local secret holder is a privileged trusted bridge; this is not proof of an adversarial shared-host or multi-tenant security boundary.

## State, logging and restart

The immutable setup bundle is not modified. Its original strict bundle doctor still passes after settings/board work and service restart. Runtime files are isolated under the separately assigned state root:

- `installation.private.json`: exact installation, bundle fingerprint and canonical origin custody marker.
- `cms.sqlite` and `board.sqlite`: separate persistent SQLite stores using the existing schema/version/revision/audit code. The shared runtime keeps optional local forecast history in installation-and-typed-scope-bound tables in `board.sqlite`; it never imports another business's archive.
- `logs/requests.private.jsonl`: append-only per-request metadata: original local log request ID, timestamp, boot ID, installation, allowlisted route, method and HTTP status. No request bodies, query strings, raw errors, actor headers, business text or secrets are logged here. Existing board mutation/rejection history remains in its own SQLite store.
- `core.lock.private.json`: exclusive active-process marker. Concurrent use is refused. A clean close releases the lock; an unclean/stale lock is **not automatically deleted or taken over**. Reconcile the original process and state before an authorized recovery.

Existing arbitrary state directories, mismatched markers, unsafe/shared targets, symlinks and public file modes are refused. No unknown file is overwritten or removed to force success. Partial failed startup state is retained for review. These are dedicated-owner custody checks, not a hostile filesystem sandbox. Runtime log rotation/retention, resource controls, restart supervision, database backup/restore and off-host retention still need the existing operations owner's reviewed deployment wiring; no unbounded new watcher or automatic deletion is introduced here.

## Optional source contract

CLI startup is disconnected and performs no provider discovery, credential reads, source scanning or current-customer fallback. Board metrics remain not connected unless explicit reviewed source evidence is injected.

Programmatic `startCoreService` accepts optional trusted `sourceOptions` for `createPortableBusinessFeed`: a strict protected binding plus the existing bounded read hooks. Installation must match, request actor must be one of this installation's owners, and every read actor must already belong to this installation. The generic module's custody/root/account checks remain in force; no source marker is invented by this service. Tracker/provider callback injection is not offered by this core wrapper. `readWidgetSnapshot` is a separate trusted server injection; its existing scope/evidence normalization remains authoritative. Do not supply either option from a browser request.

The acceptance tests use explicit synthetic source hooks solely to count authorized/denied reads; they do not claim real mail/calendar/CRM/report/provider acceptance. The ordinary runtime has neither those hooks nor a non-null source binding.

## Explicit shared-runtime composition

`startCoreService` now calls the reviewed shared `createPortalCoreRuntime`; board, prediction history/HTTP, assigned-device projection and common live-event behavior are not copied into another backend. Existing CMS and generic source boundaries remain separate. The service keeps the exact main-office route aliases above, including original-request receipt GETs; it never redirects a browser to a raw Focusa endpoint or publishes a project/scope selector.

Optional services are supplied as **protected server options**, never through the public business profile or posted JSON:

```
startCoreService({
  bundleDirectory, stateRoot, origin, bridgeSecret,
  coreOptions: {
    agentBindings, widgetSources,
    predictions: {scope, authors, outcomeActors, sourceActor},
    network: {adminActors, allowedDeviceIds, deviceAssignments, agentAssignments}
  },
  predictionReader, networkSnapshotReader,
  readWidgetSnapshot, readBusinessRevision
})
```

Only include configured keys. `installationId`, original business owners and viewers always come from the validated private bundle; `coreOptions` cannot override them. Each optional role/agent assignment is explicit trusted server authority, not a display-name inference. Additional forecast authors/outcome reviewers, board partners and network administrators can be admitted for their own scoped endpoint without receiving CMS/other endpoint permissions. Source binding still has its own account/root/custody/read-actor contract. Business Settings changes presentation only.

A `predictions` scope without a reader supports **local history only**, visibly separate from Focusa (`focusa.status:not-connected`, `focusaWritesEnabled:false`). The optional `predictionReader.recent` must be an already reviewed explicitly bound reader. The setup wrapper refuses a `binary` field and cannot start the shared factory's CLI fallback. A network configuration requires an injected approved `networkSnapshotReader`; it cannot silently enumerate Tailscale or run service-manager commands. Missing/orphan readers and authority overrides fail closed. Neither reader is discovered or installed from JSON. CLI `serve` retains the safe disconnected baseline; optional composition uses the supported programmatic entry point from a reviewed deployment adapter, not a newly cloned business-specific backend.

Shared live events expose only content-free change notices. They inspect authorized local board/history/settings revisions and explicitly configured cached-source revisions, not provider APIs. `readBusinessRevision` is an optional explicitly injected **bounded local-metadata-only** hook; absent it, generic business-source file changes are not automatically discovered by this stream. Do not use it for an external provider call. No per-card poll, new model call, scanner or recurring scheduler is created. A viewer must refetch its scoped API after a signal, and that result still needs its original evidence/acceptance checks.

Health describes configuration and the requesting actor's readable optional surfaces, not whether those services completed business work. Source access denial, absent assignment, old evidence and deliberate Windows pause remain distinct. No camera/device wake, new external membership, end-user sign-in, provider enrollment or business mutation authority follows from enabling these metadata services.

## Evidence and precise remaining gaps

Run:

```
node --test packages/agent-setup/core-service.test.mjs packages/agent-setup/portal-setup.test.mjs
```

November 26, 2026: **20 package tests passed** (nine bundle checks, four original core groups, one receipt/presentation compatibility group, four pure governance-evidence checks and two shared-runtime parity groups). The original service groups verify:

1. Two unrelated bundles, simultaneous actual loopback listeners, distinct secrets/actors/state/logs, current CMS/manifest changes, board original-request idempotence, exact-origin writes, foreign/role/body authority refusal, source read isolation and actual persisted restart.
2. Default disconnected sources, no invented business metrics, zero source/widget reads for missing/foreign bridge admission, and no query-selected account/root.
3. Safe paths/private modes, unknown/mismatched state refusal, exclusive running-state lock and wrong-installation source binding refusal.
4. Actual executable `serve`, `doctor`, denied wrong-secret doctor and `stop` commands, then the owned child's code-0 exit, closed loopback socket and released lock. Original bundle integrity remains valid.

The two new shared-runtime groups additionally prove disjoint persisted prediction scope/history and original receipts across restart in two actual services; separate approved synthetic reader invocations; administrative assigned-device filtering and intentional pause; zero denied-reader calls; no source/provider calls from the shared local live-change stream; missing-reader/binary/authority-override refusal; local-only prediction mode; and wrong-installation source refusal without raw records/scopes in browser responses. Test fixtures are not real business predictions or actual Focusa/network connections.

No provider call, real credential, cloud resource, remote device, production server, customer message, schedule, live edge or current legacy chat process was used or changed. This increment does **not** migrate legacy chat/CRM/report archives, customer histories, source account enrollment, existing outbound routines, public browser login, legacy/current-customer frontend assets, DNS/TLS/edge or signing/store state. The new generic compiled frontend has its own explicit safe export and acceptance boundary; it does not import those old assets. It does not establish shared-tenant production isolation, full disaster recovery, continuous availability or a complete remotely usable business portal. The next reviewed lifecycle is an allowlisted immutable release package plus isolated host/edge/credential setup, scoped source enrollment, actual authorized frontend rendering, bounded business acceptance, upgrade/rollback and off-host restore proof.
