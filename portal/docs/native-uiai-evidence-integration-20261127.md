# Native UIAI workstream evidence integration — source checkpoint

Owner: SimplyLucy lead; implementation slice: portal_epwa_integration.
Tracker: SimplyLucy `simplylucy-81j`, remains in progress.

## Existing requirement, not a new milestone

Engineer requirement: show native UIAI screenshot/EPWA evidence within the portal,
referenced from each project workstream. The November 27 core-integration
reconciliation found no native registry consumer in the portal and no populated
project registry in the audited installation. This source change implements the
consumer; it does not create project identities, evidence or delivery receipts.

Native source authority inspected: WPUIAI/uiai-engine revision
`07e42772f92fab32486423096e22a42d5ef0d01d`, specifically:

- `internal/routes/evidence_registry.go` (list and immutable resolve)
- `internal/evidenceregistry/types.go` (page, row and state contracts)
- `internal/routes/evidence_artifacts.go` (manifest and digest-addressed assets)
- `internal/evidenceartifact/types.go` and `store.go` (scope/policy/assets/entry)
- `internal/routes/epwa_delivery.go`, `internal/epwadelivery/types.go` and
  `contract.go` (delivery is separate from artifact/registry existence)

No binding, workforce structure, role or core authority is changed. No business
record, account, credential or historical screenshot is embedded in this source.

## Implemented projection and access chain

`createUiAiEvidenceReader` accepts an explicit installation, server-bound stream
IDs/labels, native project/workstream references and per-stream read actors.
Optional `recordId` binds a stream to an existing saved work record; no title,
account, directory, page URL or source text is used to guess that relation.

1. Typed `evidence.scopes`, `evidence.list` and `evidence.read` operate over the
   same authenticated API/CLI/browser/WebMCP catalog.
2. Native list always requests the exact project/workstream and a low-memory,
   25-row page. Every returned row is scope-checked, including native immutable
   revision, manifest digest, captured/observed dates and review/access/redaction/
   closure states. Opaque next-page custody is retained; no complete-history
   claim is inferred from a page or empty result.
3. Opening a revision resolves it natively again, reads its original manifest,
   matches the immutable entry digest and exact project/workstream/policy, and
   returns declared image metadata only. It does not make a new evidence copy.
4. Authenticated image delivery rechecks the original relation and manifest on
   every request. Only permitted PNG/JPEG/WebP assets declared by that revision
   can be fetched. Byte length and SHA-256 must match before any pixels are sent.
   Engine credentials and raw native paths/URLs never reach the browser.
5. Work displays one stream-scoped evidence panel and native image viewer with
   original review, capture and closure states. Explicit record bindings link
   back to the associated record. The existing shared live-update event is reused;
   no provider/card poll, recurring worker or schedule is added.
6. The dedicated portable core accepts an explicitly injected matching reader.
   No reader means unavailable, never an inherited installation or empty success.

## Source verification

- Eight focused evidence tests pass: native list/resolve/manifest/image chain;
  actor/foreign-stream denials without source calls; foreign project/workstream/
  revision/digest rejection; cardinality/failure/empty scope; redaction and pixel
  tampering; real authenticated HTTP/browser controls; bounded protected native
  transport; actual portable-core route mounting and foreign-reader rejection.
- Combined evidence/prediction/privileged-CLI/portable-core checks: 30 passed.
- Full neutral product suite: 255 tests passed, zero failed.
- Svelte check: zero errors/warnings; production frontend build passed.
  These are source checks, not installed browser acceptance.

## Open native EPWA delivery and installation gates

This is **native evidence consumption and screenshot preview**, not completed
sealed EPWA delivery. The registry row contains `pwa_path` but does not contain a
native delivery ID or authoritative package state. A path alone must not be
certified as a ready EPWA package. Accordingly, the DTO explicitly reports
`delivery: not-checked` and `packageState: not-checked`; the UI does not invent a
portable download or forge historical sealing.

The inspected native artifact EPWA publisher only supplies ready HTTPS record
and portable-package URLs under its actual complete-scope/public-safe contract;
private/blocked/redacted evidence must not be made public to fill the portal.
The existing production capture was unsealed and the project registry was empty
in the parent audit. These remain producer/owner integration gates, not proof of
an unavailable viewer or permission to rebinding.

Before live acceptance, the lead must:

- Reconcile real admitted project/workstream/work-item context and explicitly
  approved portal stream/record access bindings.
- Connect the existing UIAI producer/registry under that context and read back
  actual original rows; do not retroactively certify unsealed captures.
- Reconcile native EPWA delivery receipt/package linkage, including private
  audience contract, before exposing native viewer/portable/verify controls.
- Mount the reader into the installed authenticated service using protected
  server-side transport. No config, credential, proxy, schedule or service change
  was performed by this source work.
- Verify the intended actor sees the correct native screenshot in the actual
  portal at phone/desktop sizes and foreign/revoked actors cannot read it.

Native viewer/package/verify acceptance, installed rendering, deployment and
Engineer acceptance remain open. Revert the source commit to remove this slice;
there is no new database, migration or native state to roll back.
