# Portable source quality pass — November 27, 2026

Owner: portable-quality-pass. Parent integration tracker T16 / simplylucy-vsf.6 remains open.

Scope: independent source only. No installation records, secrets, live services, browser calls, packaging or deployment. Product version stays 0.1.0-dev.3.

## Verified gap and repair boundary

The source has scoped `reports.list` / `reports.read` HTTP and agent adapters, but both the standalone `/briefings` route and clean frontend generation replace the view with a disconnected placeholder. That means a connected approved report source is not usable through the portable human interface. Implement a client-neutral library and one-scroll reading sheet over those existing routes, preserving the source schema, installation scope, original dates, complete escaped text and historical provenance. Missing bindings must remain unavailable, not be shown as no reports.

Acceptance: two unrelated synthetic installation fixtures; actor/scope isolation; no source binding or client identity in browser module; no HTML interpretation; dynamic loading/error/close lifecycle; report body digest and exact text; generated-source closure and page/template parity; offline tests/type check/build. Source verification is not customer enrollment or visual acceptance. Parent owns live visual review.

## Other material gaps retained

Conversation remains a placeholder. Work, Money, Records, Search and historical request/activity aliases now use the existing scoped records.read/records.search controls through one neutral read-only browser, rather than inventing write connectors. Document bodies, processing, bank settlement and service completion remain unproved and are not claimed. No all-product functional or portability completion is claimed from the report repair. Existing generic shell differs from the installed mobile shell; parent integration remains necessary. Configurable names/menu/theme alone do not prove customer tenancy or complete language translation.

## Additional source repairs and verification boundary

- Generic record views share signed same-origin read/search controls, original source dates/status/amount/next steps, expandable evidence and safe original links. Missing sources stay unavailable, not a zero/all-clear. Public menu labels, assistant name, language formatting and office timezone come from the profile; requests/history retain their original recorded meaning. Existing shared update events refresh metadata without a new polling loop.
- Request-history aliases highlight Work rather than Talk; the actual generic shell and clean-generation template are synchronized. Composite search focus is on the label container so its icon does not collide with the input ring.
- Network UI fallback is UTC rather than a prior installation timezone and accepts the profile locale. Network DTO now has a parent-coordinated additive topology/resource contract, protected service-link setup validation, an on-demand Network & System view and existing network.read adapter parity; see portable-network-system-map.md.
- Full-language translation is not supplied by changing locale. Standalone conversation transport, source enrollment, live customer isolation, real device behavior, UI visual acceptance and product release remain separate open gates.

The source-closure audit found inherited hash drift in tracked files and an inherited shell/template mismatch. Current file hashes are reconciled only after comparing to the pinned product HEAD or explicit changes in this task; old expected hashes are preserved in the provenance reconciliation record. No historical author, execution or review is invented.


## Parent-authorized follow-up: Network & System

Parent approved the precise additive graph DTO, actor capability helper, protected serviceLinks setup allowlist and mesh-failure correction. Pure server graph/view modules and read-only UI are implemented without importing another installation. Typed network.read now verifies optional graph/resource scope. The same canonical protected read is used by local HTTP, private CLI and optional WebMCP. Technical facade setup uses the data-free capability identity rather than requiring business-board access. No role is broadened; network-only assigned administrators do not inherit business-board permission. The existing metadata collector runs only when explicitly invoked by the caller; tests inject fake command execution.

## Verification result

- New report/record/network contracts plus existing shared controls/private CLI/browser-facade regressions: **58 passed, 0 failed**.
- Focused source closure, independent import/provenance checks, generated route/template parity, two-fixture report/record/network checks and browser-facade tests: **37 passed, 0 failed** after documenting/reconciling inherited hash drift and synchronizing the generic shell template.
- Svelte check passed with **0 errors**. Production static build completed. Runtime browser acceptance remains the parent's responsibility; this source work did not open a live browser or contact a provider.
- Original API read contracts and product versions remain. No deployment, packaging, remote push, customer enrollment, credentials, role changes, scheduler or real service command was performed.


Full-suite follow-up found an inherited test fixture that omitted the scoped business-read contract's current/coverage/work/documents/upcoming fields. The server correctly refused the malformed view; the fixture was updated to the actual contract and now asserts HTTP status before inspecting history. Production validation was not weakened. The parent-authorized upstream governance requirement was added to AGENTS.md; no upstream checkout, live Focusa binding or runtime change was executed by this source task.

Final full offline regression: **205 tests passed, 0 failed**. Final Svelte check: **0 errors, 0 warnings**. Static production build succeeded, including the report reader, record routes and protected System route. These source/build results do not count as the parent’s requested visual-review cycles, installed customer behavior or Engineer acceptance.

Default Work and metadata Search exclude the specifically classified unreviewed operating-partner requests; those records remain reachable in explicitly qualified request/history views. This preserves the raw canonical audit record without turning technical follow-through into owner business work.
