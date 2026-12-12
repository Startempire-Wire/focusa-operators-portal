# Portable event-driven PWA updates

Engineer requirement, November 30, 2026. This product contract is independent of any installation identity, domain, source root or actor.

- Default automatic; react to actual deployment/version changes, check on app open and use a browser-local three-hour fallback. Do not refresh an unchanged interface. Offer manual while open and chosen-interval modes.
- `pwa-update-policy.v1`: mode `automatic | manual | interval`, intervalMinutes integer15–10080, initial180. Persist only app-scoped non-sensitive display preferences. Browser/device overrides are not business authority or installation defaults.
- `pwa-deployment.v1`: configured appId and immutable interface version. An office/business-record change is not a deployment event. One optional watcher/subscription plugs into the existing authorized event stream; no new cron or source/provider poller.
- Download/waiting, safe activation and cache retirement are separate. Dirty/pending work or an unknown app tab blocks automatic activation. Manual action never silently discards drafts.
- Old/unknown tabs retain their required old public assets. Retire only obsolete owned versioned interface caches after activation and client-version readback. Never clear user records, drafts, auth, cookies, IndexedDB or unrelated cache namespaces. Preserve network-only private data and no write replay.
- Settings/status are accessible and bilingual; use the same typed control contract for UI and supported agent operations. Never claim browser-local preferences are remotely controlled without an actual authenticated binding.
- Two unrelated installations and two consecutive real interface versions must prove isolation, event/launch/fallback behavior, manual/no-op behavior, multitab safety and protected-state preservation. Installed browser proof is separate from source tests and formal sealed evidence.

The source observer accepts explicit protected source bindings. The browser receives only the data-free app/version descriptor. Missing, invalid, replaced or foreign sources are unavailable, not an invented unchanged version. Actual deployment, rollback and source-to-artifact receipts belong to the installation, not neutral product code.

## Static-shell migration boundary

A source-diverged installed shell must not be rebuilt from a stale checkpoint. The optional `legacy-stream-bridge.mjs` adapter subclasses the native EventSource constructor only to attach a deployment listener to the explicitly configured existing same-origin stream. It opens no extra connection and preserves all ordinary stream behavior; new source-native shells should dispatch `pwa:deployment-version` directly from their one transport owner. The static overlay builder preserves the actual immutable baseline byte-for-byte except explicit head metadata, update assets and the duplicate legacy registration; its private manifest is stored outside the web root.

The browser facade is `window.pwaUpdateControl.catalog/execute`, with exact app/origin/scope context binding on every operation. Native WebMCP is feature-detected and wraps this same owner; absence is reported, never polyfilled or advertised as parity. Server CLI cannot change an arbitrary browser/device preference.

## Portable setup parity

The package-owned frontend template uses the same startup owner and prerendered version endpoints. Its reviewed source selection explicitly retains the 12 common update source/declaration files and allows only the two generated version endpoints, without weakening private-state/import fences. The core service takes only optional trusted `subscribeDeployment` / `closeDeployment` functions, passes the subscriber through the existing authorized stream owner and invokes an explicitly supplied disposer at close. Without injection it discovers no default source, origin, private path or watcher. The core owns individual stream unsubscription; a launcher constructing a version observer must dispose it itself or provide the matching disposer hook. Browser/device preferences remain separate from server settings and CLI authority.

Template/import closure and scoped core tests are source proof, not a clean install, product ZIP or third-party PWA deployment claim.
