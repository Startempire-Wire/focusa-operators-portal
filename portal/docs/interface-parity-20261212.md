# Interface reconciliation — December 12, 2026

## Correction to the first source delivery

The original `v0.2.0-dev.1` source-accounting gates did **not** establish visual parity with the observed installation. A rebuilt-browser comparison reproduced real differences: omitted shared mobile CSS, two-row phone chrome, a four-item dock with no More sheet, a flattened Settings page, extra overview onboarding/transport text, and different reading spacing. Source/module coverage is not interface acceptance.

The corrective source change reuses the reviewed generic predecessor presentation layer while preserving the product's explicit installation injection, workforce context, actor-bound tools, original receipts, notification owner and newer calendar controls. No installation configuration, records, saved preferences, private guides or credentials are part of the correction.

## Requirement-to-artifact matrix

| Source / requirement | Intended surface | Implementation evidence | Rendered evidence / state |
| --- | --- | --- | --- |
| Observed installation and reviewed generic responsive layer: compact single-row phone brand and four named-accessible tools | All business pages | `mobile-experience.css`, `+layout.svelte`, `GlobalUtilities.svelte` | Live baseline captured through primary cloud UIAI; corrected candidate inspection recorded separately; formal acceptance remains open |
| Four primary destinations plus a More sheet; safe focus, close and all remaining visible configured destinations | Mobile office navigation | Bits UI Dialog portals in shared layout, complete configured menu, viewport-owned dock, measured header/dock | Supporting isolated cloud-browser interaction checks, not a native UIAI acceptance claim |
| Business / Your screen / Connections remain distinct settings destinations | Settings | Shared route/template uses Tabs and URL-selected section; personal calendar display and durable notification owner retained | Synthetic settings reads and non-submitting form/navigation checks only |
| Fold business identity, region and service context without removing portfolio edits or original publish/restore custody | Business Settings | `BusinessSettings.svelte` grouped details | Synthetic saved defaults only; no customer settings published |
| Compact calendar/card overview, warnings visible and quiet healthy transport text | Office Overview | No redundant welcome card; warning-only live note; full card details/source retained | Compare structure, not business data or connected-state equivalence |
| Meeting-link feature retained without duplicate homepage chrome | Calendar / Connections | Dedicated Calendar still exposes `MeetingLinkActions`; CalendarSettings remains in Connections | Provider/link creation and sharing were not exercised |
| Same typography, semantic weights, local color-emoji assets and responsive reading layer | Shared shell/cards | Reviewed CSS, 11 OFL color-font subsets and required source-selector entries | Assets have literal source-closure verification; font appearance is supporting inspection only |
| Engineering screens remain separate from business navigation | Team / history / reference / computers | Shared technical shell; existing protected routes and explicit actor checks unchanged | Synthetic engineering rendering only; owner-scoped production denial is not weakened |
| Transferable templates must use the same corrected screen source and assets | Export/source composition | Synchronized route templates, explicit required responsive CSS/font selection | Source-tree closure verification; no installation/export/deploy initiated |

## Intentional differences

The portable product displays its own configured name/logo, source availability and authorized controls. It never imports an installation's branding, source records, workforce assignments, permissions or private settings simply to imitate a populated screenshot. Those differences are expected; missing navigation and presentation code were not.

## Verification boundary

The primary cloud UIAI engine can inspect the authenticated live installation but rejects a loopback candidate under its private-address policy. An explicitly selected, isolated **cloud-hosted Chromium** runtime provides supporting synthetic candidate inspection without changing that policy, exposing a port, modifying production, or using Windows. That does **not** satisfy the 50-observation **primary UIAI** acceptance requirement in `ui-browser-acceptance.md`. Formal primary-browser and Engineer acceptance stay open. Counts and executed results belong in the dated verification receipt, not inferred from source presence.

The published tag is left immutable as the original delivery. This corrective source belongs to current `main`; publishing source is not deployment of the live portal.

## Reproducible synthetic browser regression

After `npm run build`, supply the explicitly selected approved cloud Playwright module and browser executable, then run `npm run test:browser`. `PORTAL_PLAYWRIGHT_MODULE` is required; `PORTAL_CHROMIUM_EXECUTABLE` selects an existing executable. `PORTAL_BROWSER_OUTPUT_DIR` optionally selects a pre-existing private evidence directory. Without an explicit module or build the check fails instead of silently skipping.

The test owns a disposable loopback-only preview and synthetic settings database; it refuses business writes and blocks all non-fixture browser requests. It exercises real persisted appearance choices, hydrated navigation, the More sheet and focus restoration, settings groups, natural scrolling, technical separation, and zero global overflow/runtime errors across four widths and both themes/densities. It closes its browser, HTTP server, streams and database. The resulting report and screenshots are supporting candidate evidence, never primary UIAI or customer acceptance. This check catches the browser-only undefined menu-ref initialization reproduced during this correction; compiler/SSR success alone did not catch it.

## Executed corrective-candidate checks

- Full offline suite: **487/487 passed**; component/compiler/SSR suite: **13/13 passed**.
- Strict type/Svelte check: **zero errors, zero warnings**; production frontend build passed.
- The shipped `test:browser` check executed **96/96 passing synthetic cloud-Chromium observations**: six route/states across four viewport sizes, both themes and both densities. Appearance was chosen through the actual controls and checked after navigation; the More sheet opened and closed with focus restoration, settings groups opened without publishing, and natural-scroll dock geometry was checked.
- Representative neutral screenshots were inspected, including the settled More sheet, phone overview, phone Settings and desktop Settings. These prove supporting source-preview appearance only, not connected customer data or all-source business outcomes.
- The missing shared layer, older Settings/navigation markup and browser-only menu-ref failure were corrected; original failed checks were retained in private evidence. Formal primary UIAI and Engineer acceptance remain open, not converted into green status by these counts.
