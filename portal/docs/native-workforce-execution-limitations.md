# Native execution verification limitations

Verified against official Focusa v0.9.212 and current Sovereign OS workforce catalogue revision e344178075fa1132c54358ebc0b942038fe5ba74 (November 28, 2026). Installation receipts remain private, outside this portable product.

## Context source preparation

The Context owner can reject a stale canonical version with HTTP 409 `writer_conflict`. It explicitly supports reconciliation with the same idempotency key and a fresh version. Source preparation now does this once, without changing content or scope. Native rejection metadata is retained without source payloads. Transport uncertainty, read-model lag, denials and rate limits are never retried automatically. The exact reason for the historical generic source rejection was not retained and is not retroactively asserted to be a version conflict.

Installation readback verified the original failed assignment's source and its approved role revision in the original attachment. Parent tool readback is not worker execution. The failed business job remains failed, not replayed or silently replaced.

## Silent Session control plane versus execution

A separate no-tools diagnostic probe used one exact session/run/generation. Preflight, creation and durable approval succeeded. Start initially failed with `temporal_priority_missing`. Native temporal-owner recovery admitted a short-lived, source-grounded frame with no deadline or urgency; the same denied start was reconciled before retry.

The accepted start returned `start_requested`, not execution. Canonical state remained `validating`, events contained only draft/start requests, stdout was empty, and no completion receipt existed. Official `silent_sessions_lifecycle.rs::start` appends a request event and updates the projection; this does not itself demonstrate process launch. A separate runner handoff remains required and unverified. Do not add a replacement scheduler or label a created run timestamp as a process start.

Cancellation was also tested on the same probe with exact native approval and source-defined `silent-session:control` guard. The owner rejected it with HTTP 409 `invalid_transition`: current v0.9.212 cancellation accepts running/waiting/blocked/paused, not validating. The diagnostic remains retained and unresolved; cancellation is not claimed complete. Do not retry start, create a replacement, erase native records or reset elapsed budgets to hide this defect.

The CLI exact-run status decoder also rejected the native response, while supported REST exact-run status readback succeeded. Doctor readiness checks did not establish execution.

## Browser WebMCP

The authenticated installed cloud browser was checked in a secure context. `navigator.modelContext` and `navigator.modelContextTesting` were absent. The shared `portalOperator.execute` facade was present. Native WebMCP support is therefore unavailable on that tested browser, not merely untested, and facade parity must not be reported as native browser support. No browser security flags or alternate endpoint were substituted.

## Acceptance still open

Successful execution and rendered output/tool acceptance for the original business assignment; native runner handoff and completion proof; cancellation from validating; native WebMCP on a supporting browser. These are distinct from repaired source preparation and passing portable-product tests.
