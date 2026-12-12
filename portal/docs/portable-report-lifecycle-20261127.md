# Portable saved-report lifecycle review — November 27, 2026

Source-only T09/T13/T16 follow-up, based on neutral product commit
`42c4475df6f6f0c1f1aa06178ba0ec1b97fa9353`. Product version remains
`0.1.0-dev.3`. No native installation source or data was imported.

## Reproduced defects and bounded repair

The library refresh control can start a read while existing report links remain
usable. Opening one of those links before the refresh completes starts a body
read under the earlier installation/saveScope. A successful changed-scope refresh
closed the sheet and cleared its selected report, but did not invalidate that
pending body read. Its late response repopulated **latent selected state** while
the sheet stayed closed. The test does not establish visible report leakage.
A failed refresh had the same late-state retention defect.

The component now invalidates the reader generation and aborts its body read
before clearing scope-sensitive state on either condition. Late completions are
ignored even when a transport does not honor abort. The same invalidation is
reused on close, route exit and component cleanup. A successful same-scope
refresh retains a valid pending read. No report transport, permission, ABI,
HTTP/CLI contract, source binding or business write changed.

Closing the sheet previously preferred its captured opener even when that anchor
had been disconnected. Focusing a detached anchor did not return focus to the
page. The callback now chooses the opener only while connected; otherwise it
uses this library's existing focusable heading. It does not select another
page's input, and does not move focus after component disposal.

## Evidence and limits

`tests/portable-report-lifecycle.test.mjs` parses the real component script and
compiles its actual state declarations and lifecycle functions with the pinned
installed Svelte client compiler/runtime. Framework navigation and a small DOM
focus model are injected; both unrelated synthetic installations use the real
neutral report client, metadata validation and SHA-256 body verification.
Synthetic fetch deliberately allows completion after abort to exercise the
generation fence, rather than treating cancellation as proof.

Before the source repair, four of eight regressions failed: foreign-installation
drift, same-installation actor/saveScope drift, failed refresh and removed-opener
focus. The other four already passed: same-scope valid read, close before late
body, connected opener and direct-link heading fallback. After repair all eight
pass, alongside the five existing report-client contract tests.

Final offline verification: `npm test` passed **247/247**, including independent
import/provenance checks, reviewed frontend selection/closure and existing
two-installation scope contracts. `npm run check` reported **0 errors and 0
warnings**. `npm run build` completed the static production build. The first
closure attempt correctly required staging the reviewed source before reading
its Git index; it passed in the full run after staging, without weakening that
check.

These are installed-compiler/control-flow and contract tests, **not browser
rendering, visual review cycles, live identity revocation, enrollment, deployment
or Engineer acceptance**. Source disclosure presentation, any native parity
transfer, actual intended-actor browser review and full requirement closure
remain with the lead. No browser, provider, daemon, scheduler, live business
write, package export, remote push or deployment was used by this task.

## Source closure and rollback

The changed component remains within the existing reviewed reports source
prefix and route/template selection. No additional runtime import was added.
The new test imports only this checkout's report client, Node built-ins and the
pinned development dependency compiler/runtime. Development dependency staging
is ignored, not shipped source. `source-origin.json` records current hashes and
the previous component hash without rewriting historical source attribution.
Rollback is the inverse of this bounded source commit; no runtime state or
installation migration is required.
