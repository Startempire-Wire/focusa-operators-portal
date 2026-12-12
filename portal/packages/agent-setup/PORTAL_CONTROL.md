# Portable portal agent controls

The technical operating partner can operate existing typed portal APIs without a browser. The optional WebMCP facade calls the same controls; it does not become a second authority or a requirement for core operation. This is source/client tooling only: no deployment script, final archive, provider, scheduler or live installation is changed here.

## Included surface

`node packages/agent-setup/portal-control.mjs catalog` returns the current machine-readable JSON Schemas. An explicit private technical context adds the separately assigned technical controls; use the actual catalog rather than a stale documented count.

| Area | Controls |
|---|---|
| Settings | Read; original-request read; full publish/restore; partial branding, office, content, appearance and update groups |
| Menus and service links | Replace lists; rename/show one approved menu entry; reorder all approved entries; add/patch/remove one service link |
| Business cards | Read with source availability; full layout save; configure/move/resize/add/remove one card; restore; record assigned work feedback |
| Saved report library and bodies | List scoped saved report metadata; retrieve one original text body, preserved send date and explicit saved-register provenance |
| Snapshot record search | Bounded, accent-insensitive search of metadata in the existing scoped record snapshot; not full Workspace/document/report-body search |
| Connected business records | Read the scoped native/portable business view; preserve original content, dates, source status and explicitly incomplete coverage |
| Source-qualified insights | Read only the source-qualified insight cards on the current actor’s saved readable board; preserve original record qualifications and dates |
| Connections | Read approved catalog/status; original-request read; CAS selection save; bounded approved read check |
| Looking ahead evidence | `outlook.evidence.read` with optional `horizonDays` 7/30/90 (default 30); derives only admitted dated records, not predictions or completed outcomes |
| Forecasts | Read saved forecast history/business outlook, not issue arbitrary probabilities or write financial outcomes |
| Technical context only | Read the assigned computer/network overview; no arbitrary device commands |

The catalog contains exact fields and limits. No command accepts an actor/tenant/role override, URL/path for an arbitrary HTTP request, credential value, provider identity, financial action, email send or source-metric override. Source/option IDs must come from the server's approved catalog; the final server guard remains authoritative.

## Private CLI configuration

The operating partner prepares this from the **approved existing installation profile and credential custody**, not by giving the business owner technical setup homework. The configuration and referenced secret must be owned by the executing user, regular nonsymlink files, mode0600. Paths are canonical. The journal directory is mode0700.

```json
{
  "schema": 1,
  "installationId": "example-office",
  "origin": "https://office.example.test",
  "baseUrl": "http://127.0.0.1:48100",
  "mode": "portable-bridge",
  "actor": "assigned-main-operator",
  "secretFile": "/srv/example/agent/bridge.private",
  "journalDirectory": "/srv/example/agent/control-intents",
  "technicalScope": false
}
```

`baseUrl` must be the exact approved HTTPS origin or explicit HTTP loopback bridge. Redirects are refused. `native-bridge` sends only `x-simplylucy-bridge` / `x-simplylucy-actor` and `x-simplylucy-surface: office` (or `technical` for an explicitly configured technical context); `portable-bridge` sends only `x-portal-bridge-secret` / `x-portal-actor`. The native server accepts exactly `office` and `technical`, not `business`. Authentication failure never switches modes, identities or credential classes. Settings responses are additionally pinned to the configured installation/actor save-scope hash. Technical scope does not grant a server role; the server must already authorize that assigned actor.

Commands take a private JSON input file, not business content or secrets in arguments:

```sh
node packages/agent-setup/portal-control.mjs catalog --config /srv/example/agent/control.private.json
node packages/agent-setup/portal-control.mjs settings.read --config /srv/example/agent/control.private.json
node packages/agent-setup/portal-control.mjs settings.branding.patch --config /srv/example/agent/control.private.json --input /srv/example/agent/original-branding.private.json
```

Example original input:

```json
{"expectedRevision":4,"requestId":"original-branding-request","patch":{"businessName":"Example business","accentColor":"#285942"}}
```

Read the saved revision first. The request ID is the original work identity, not a newly generated retry identity. CLI results are JSON. Exit0 means a read/check or independently confirmed result; exit2 means rejected/uncertain/not-submitted/existing-original state requiring agent reconciliation. Exceptions return bounded generic error information, never configuration, secret values, raw transport errors or argument dumps.

## One typed SDK, not parallel business logic

`shared/portal-agent-controls.mjs` is browser-safe and exports:

- `portalControlCatalog({technicalScope})` and strict JSON Schemas;
- `validatePortalControlInput(command,input,context)`;
- `createPortalControls({request,journal,installationId,technicalScope})`;
- `createBrowserPortalControls({origin,installationId,technicalScope,fetchImpl,storage})`;
- canonical intent serialization/hash helpers.

The transport exposes only fixed existing endpoints. Granular edits first read the actual saved object, require the supplied current revision, merge only the declared fields, validate the resulting settings/layout and submit through the original endpoint. Full publication replaces the supplied complete object; it does not retain omitted optional groups invisibly. Menus cannot hide Office/Settings, service links remain secure plain links, PNG logos retain the existing size/shape boundary, and client-side edits cannot appoint agents or select business accounts.

Board additions require a currently `canAdd` approved catalog entry and still face the server's fresh connected-only guard. Existing cards/feedback do not become source verification. Partial agent layouts remain subject to the server's assigned-type rules. A work note cannot change a KPI or report a verified business outcome.

Connections use exactly `/api/chat/portal-settings?section=connections`. A save sends `{operation:'save',expectedRevision,selection,requestId}`; its selection is one approved type/source/option/enable/update policy. A check sends `{operation:'check',sourceId,optionId}`. Result state `checked` means the check returned—it does **not** mean connected, repaired or healthy; inspect the returned check's actual status/retry time. Quota/admission and provider timing stay server-owned. No automatic check loop or retry is installed.

Operator recovery receipts are **not** exposed as an automatically confirmed generic write: that endpoint records separate assigned-source metadata, has different update semantics and cannot prove repair. Its existing server-owned operator hook remains the automatic authority. Credential enrollment and consequential business actions are outside this facade.

## Source-qualified insight reads

`insights.read` takes `{}` through the SDK, privileged CLI or optional WebMCP facade. It performs one ordinary authenticated GET to the **existing** `/api/chat/widget-board` route; there is no guessed insight endpoint, actor override or new provider read path. The existing board response must pass its schema/revision/save-scope and configured-installation checks. Malformed insight groups, foreign installation IDs and invalid evidence shapes fail closed rather than becoming an empty result.

The read result is `portal-insight-cards.v1`, with the original `installationId`, `saveScope`, `boardRevision`, and `cards`. Each card retains widget/type identity, original source status/dates, the entire qualified `insightGroup`, approved insight origins and assigned agent’s reported evidence. No source date, amount, completion, freshness or agent-report confidence is upgraded. Only saved readable board cards are represented; `coverage.complete` is always false and an empty list does not establish that no business matters exist. No publication intent or replay is needed for this read.

```sh
node packages/agent-setup/portal-control.mjs insights.read --config /srv/example/agent/control.private.json
```

**Records follow-through:** the scoped native/portable business response and `records.read` contract are now implemented below. Report reads and bounded record-metadata search are implemented below; conversation parity, broader search and installed acceptance remain separate unfinished work.

Source verification for this slice: 33 tests passed across shared controls, privileged CLI and recovery-control suites. New checks cover real source → real board → authenticated native/portable HTTP clients, foreign installation/actor rejection, malformed groups, browser transport, optional WebMCP dispatch and unchanged amounts/dates/completion qualifications. No installed or native-browser WebMCP availability is claimed by those tests. Parent owns rollout, live intended-actor readback and overall T06 closure.

## Scoped connected business-record reads

`records.read` takes `{}` and makes one fixed authenticated GET to `/api/chat/business`. This means the business office’s connected records, **not** the separately protected technical conversation-record route `/api/chat/records`, a whole-Workspace search, or a record mutation. No input can select an account, actor, installation, root, path or search scope.

The additive `portal-business-records.v1` response preserves the legacy business view’s fields and semantic revision unchanged. It attaches `installationId`, full SHA256 `saveScope` of canonical `{actor,installationId}`, and `recordCoverage` with `complete:false` and `scope:'connected-business-records'`. Original source availability/currentness/dates, saved amounts, request responsibility and unverified-completion meanings remain unchanged. An unavailable source is not turned into an all-clear. The shared client rejects unscoped, mismatched or malformed results; privileged CLI additionally checks the configured installation **and actor** hash. A synthetic receipt field cannot bypass the direct business-response scope check.

Server composition:

- `server/business-records-view.mjs` gates the actual authenticated actor before invoking the already-bound reader. It derives metadata from trusted server arguments and rejects a foreign source installation.
- Native `server/chat-server.mjs` uses the successfully initialized core installation ID, requiring a matching initialized settings identity when present. Existing business access stays exactly the established `officeOwner` / `lucy` rule; no board owner/agent is automatically granted business access. A no-core or mismatched identity retains the old unscoped UI response and cannot pass the typed read. Existing business events and provider/source behavior are unchanged.
- Portable `packages/agent-setup/core-service.mjs` exposes the same fixed route through its existing bound feed. Manifest owners/viewers and the source binding’s `readActors` both remain authoritative. The existing `/api/core/sources` route stays unchanged. Source-root markers/account/request-actor checks continue to run; a wrong marker yields unavailable records, not another root/account or a completed search.

```sh
node packages/agent-setup/portal-control.mjs records.read --config /srv/example/agent/control.private.json
```

Verification: 56 focused controls/native/portable/feed tests and 17 chat/recovery/projection compatibility checks passed. The 13 relevant native/CLI cases passed again after tightening direct actor-scope validation. Integration tests use real native and portable loopback servers, two independent portable source-root markers and SQLite request stores, original-date/response-vs-service qualification assertions, foreign actor/install/credential rejection, malformed shapes, signed browser semantics, legacy UI compatibility and stable semantic revision. These are source/local-fixture checks, not production delivery proof.

Rollout requires the matching shared client plus the native server module and new `business-records-view.mjs`; the parent must preserve the installed native conversation patches when integrating the small route change, use its established safe service rollout, and verify authenticated live readback without returning private record contents. Portable source rollout similarly includes the helper module and core-service change. No migration, scheduled task, credential or business-write operation is involved. Roll back the small route/import and client commit together (preserving unrelated work); legacy UI fields and underlying data are unchanged. Overall T06 and intended-user/browser acceptance remain open until the parent verifies them.

## Saved report library and actual bodies

`reports.list` takes `{}` and reads `/api/chat/reports`. `reports.read` requires `{id}` with exactly 32 lowercase hexadecimal characters and reads `/api/chat/reports/<id>`. Both use the current authenticated actor; neither accepts a provider ID, root, account, path or recipient override.

- `portal-report-library.v1` returns the existing historical index (at most 90 rows), original send dates, valid-register `total` and `omitted` count. It is not a count of every report or email ever sent.
- `portal-report-body.v1` returns the **actual stored plain text**, exact report ID and original report/send dates. It includes a SHA256 fingerprint of that returned text. The client independently recomputes the fingerprint and rejects changed text, the wrong requested ID or an invalid scope.
- `provenance.basis` is `saved-sent-report-register`; `sourceState` is the existing archive producer’s `sent_verified` marker, not a new live provider check. `bodyIntegrity:'matches-recorded-sha256'` means the text matches the hash retained in its source record. Old records lacking an original hash are explicitly `original-hash-not-recorded`; their returned fingerprint is only a current text fingerprint, **not** invented original-source proof. A present but mismatched original hash is rejected. `deliveryRechecked:false` is always explicit.
- Both results include the server-derived installation/actor save scope, `historical:true` and `coverage.complete:false`. Source recipient, provider message ID and filesystem root are never returned. Library metadata cannot substitute for body retrieval.

The existing `readPublishedReportCards` retains its metadata-only count contract and never exposes title/body. Its generalized same-archive reader, `readPublishedReports`, serves body/index reads with existing record-size/schema/recipient/state/date checks plus root/symlink and stored-hash validation. The native `readBusinessReports` remains an explicit compatibility adapter with its established recipient pin; that pin is not inherited by another office.

Portable mounting requires **explicit trusted server composition**, not browser configuration or discovered files:

```js
startCoreService({
  // existing reviewed bundle/state/origin/bridge options,
  reportOptions: { binding: assignedReportBinding }
});
```

`assignedReportBinding` uses the existing validated business-source binding contract: exact installation/account/request actor, explicit read actors and canonical root. The existing `.portal-business-source.json` marker must match that binding before archive reads. The manifest owner/viewer and source read-actor checks both apply. No report binding means a precise 503, not an empty library or another account. This extends the already supported published-register format; it creates no report producer, provider, schedule or send operation.

### Merge and rollout boundary

The independent product’s `core-service.mjs` is more advanced than this native repository baseline: it already has `businessSnapshotReader`, `/business/insights`, `sourceLinkOrigins`, assigned recovery/connections/routine readers and settings operators. **Do not replace it with this branch’s whole file.** Transplant only the additive report imports, `reportOptions` binding validation/composition, fixed list/body route recognition and report dispatch; preserve its existing business reader and other routes/options. No independent-product file was edited by this worker.

Likewise the installed native chat server has accepted history/recovery changes absent from this repository baseline. Apply only the additive scoped-report import/composition and existing reports-route call-site change, retaining those installed patches. Include `scoped-report-reader.mjs`, updated `business-reports.mjs` and updated `published-report-card-reader.mjs` before activation, plus the matching shared client. A trusted `businessReportsRoot` argument exists solely for explicit server composition/testing; production defaults remain unchanged. Rollback restores that small native patch and the prior three reader modules together, preserving unrelated changes. No database migration or business-data mutation is involved. Parent owns safe rollout and actual signed-browser body/fingerprint/provenance readback; this source run did not deploy.

## Honest record-snapshot search

`records.search` takes `{query,limit?}` (query 1–240 characters, nonblank after normalization; default limit 25, maximum 100). It reads the same authenticated `portal-business-records.v1` snapshot and filters local metadata with the office UI’s accent-insensitive text normalization. Search fields cover recorded title/business/summary/status/date/amount qualifications from `office.items`, `work`, `documents` and `upcoming`. Original matched rows remain intact, including their source dates and completion qualifications.

The `portal-record-search.v1` result names its scope `connected-business-record-snapshot-metadata`, retains the source availability/currentness and coverage, and reports matches/truncation **within that snapshot only**. `coverage.complete` is false even when no match exists. Document bodies, report bodies, message bodies and other Workspace sources are not searched. This is supported bounded read control over an already authorized source, not a new search endpoint/provider, a whole-Workspace search, or full search-feature acceptance.

Source verification for this slice: 59 focused tests passed, covering actual native and two separate portable archive/source → HTTP → privileged client body retrieval; original dates and integrity/provenance states; foreign actor/installation/account/root marker, unavailable archive, malformed IDs/traversal/symlink/tampering; unchanged legacy UI and metadata cards; signed browser/optional WebMCP paths and malformed-response rejection; and bounded snapshot search. An initial HTTP fixture teardown-order failure was fixed and the relevant tests rerun successfully. No live body delivery or browser-native WebMCP availability is inferred.

## Original-intent and uncertainty custody

Before POST, a write persists its exact fully transformed payload, input hash, original revision/request ID, resource and server-issued actor/installation save scope. The CLI fsyncs private intent files and directory entries, marks dispatch before sending and retains full confirmed history in a private `confirmed/` archive. Namespace/file names are hashed; credential values are never journaled. Multiple installations/actors do not share request identity.

A fresh response/HTTP200 is insufficient. The client reads the original request endpoint separately and checks request ID, exact canonical payload hash, applied revision and save scope. A lost response can therefore recover without another POST. Existing originals are reconciled **before** trying to re-transform against a newer saved version. Reusing an original reference for different intent conflicts locally.

An uncertain/dispatched earlier write fences new IDs for the same resource/scope until its original result can be reconciled. There is no blind replay, automatic new-ID retry, retry storm or role fallback. A definite structured API refusal plus an independent original lookup with no matching effect is recorded `rejected`, not misreported as applied or an outage. A preparation interrupted before dispatch stays `not-submitted`; the technical operator retains its original private evidence rather than making the owner recover it.

Browser intent storage is private to the current origin/tab session and keyed by the server's save scope. Unconfirmed payloads stay exact across ordinary reloads. After confirmation it keeps compact input/intent hashes and original references rather than duplicate large logo payloads; the server retains authoritative revision history. It stores no bridge secret. Clearing browser/session storage does not authorize replay of an existing server request; an unmatched existing original is reported as such.

### Required receipt contract

Settings and connection saves expose `{requestReceipt:{requestId,requestHash,appliedRevision}}`. The parent added the same board receipt projection in its separate server change; this SDK deliberately stays uncertain with an older hashless board response.

Canonical hashes use recursively key-sorted JSON and SHA256:

| Operation | Hashed object |
|---|---|
| Settings publish | `{operation:'publish',expectedRevision,settings}` |
| Settings restore | `{operation:'restore',expectedRevision,restoreRevision}` |
| Board layout | `{kind:'layout',expectedRevision,payload:widgets}` |
| Board feedback | `{kind:'feedback',expectedRevision,payload:feedback}` |
| Board restore | `{kind:'restore',expectedRevision,payload:{targetRevision}}` |
| Connection save | `{operation:'save',expectedRevision,selection}` |

Settings/connections save scope is the full SHA256 of `{actor,installationId}`; board scope is its established24-character prefix. A scope is not a browser-supplied permission grant.

## Optional WebMCP

`shared/portal-webmcp.mjs` exports `registerPortalWebMCP({document,controls,technicalScope,signal})`. The parent shell can import it and dispose on route/session teardown. It uses feature detection, secure-context admission, `document.modelContext.registerTool(tool,{signal})` and abort cleanup. It does not use `navigator.modelContext`, obsolete unregister methods, a polyfill or an experimental dependency. Registration absence/failure returns an unavailable handle without throwing into core operation.

This follows the [November24 draft API](https://webmachinelearning.github.io/webmcp/) and [Chrome's official guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/webmcp). WebMCP remains an optional evolving browser feature; no flags, origin-trial enrollment or packages were installed. Tool schemas/actions come from the same SDK catalog. Reads are annotated read-only, responses untrusted content, and presentation writes consequential. Browser execution uses the existing same-origin signed session; no bridge credential or actor selector enters the bundle.

## Verification and remaining integration

`node --test shared/portal-agent-controls.test.mjs packages/agent-setup/portal-control.test.mjs` passes21 tests. These cover native settings/board stores, two independent real loopback HTTP settings APIs, deterministic header modes, private config/secret/journal handling, cross-installation refusal, granular layouts and connected-only guard, exact original hashes, lost-response recovery, restart/new-ID fencing, concurrent CAS refusal, connection section/probe contract, actual same-origin browser-transport semantics and optional WebMCP registration/abort/failure.

The board test projects the already-existing native receipt hash exactly as the parent's separate receipt change does; Connections SDK tests exercise the child's published typed contract. No live source, server, browser, privileged session or business record was changed by this worker. Parent owns server mounting, assigned settings operators, approved connection/probe/operator wiring, optional shell import and hosted validation. These controls are not a completed deployment, a native MCP server or a claim that every business source is connected.

## Read-only business outlook evidence

`outlook.evidence.read` accepts `{}` or `{"horizonDays":7|30|90}`. It executes one existing protected `GET /api/chat/business`, validates the installation/actor-bound records response, then applies the shared browser-safe projection. It adds no backend route, source discovery, provider refresh, Focusa write, schedule or role. CLI and optional WebMCP catalog this same operation as read-only; browser WebMCP support still requires actual feature detection. Source/check dates, stale or unavailable coverage and omitted counts stay explicit. Preparation never becomes a completed business outcome. See [portable outlook evidence](../../docs/portable-business-outlook-evidence.md).

Outlook results preserve the records view’s required opaque `saveScope` alongside `installationId`. Browser refresh continuity compares both; a same-installation actor/role scope change clears earlier evidence. The hash is never accepted as a read permission or role grant. Canonical note and appointment titles up to 500 characters are retained in full.
