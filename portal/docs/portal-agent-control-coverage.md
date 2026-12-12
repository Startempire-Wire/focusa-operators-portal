# Agent control coverage — implementation checkpoint

T06 of portal-faithful-implementation-tasks-20261126.md. Date: November 26, 2026 PST. Source audit only; not full installed/browser acceptance.

| Capability | Typed API/CLI/WebMCP contract | Remaining acceptance |
|---|---|---|
| Business settings/branding/appearance/menu/links | Read, granular patch, replace, publish, restore, original receipt | Intended actor/browser, cross-device saved revision and all visible surfaces |
| Structured editable guide | Section/block add/edit/remove/order and original receipt | Installed editor/viewer, saved version/restore, both themes |
| Cards/configuration/layout/order/feedback | Read/configure/add/remove/move/resize/save/restore/order/feedback | Real drag/keyboard/reload, focus freeze, measured source outcomes |
| Approved connections | Read/save/check/original receipt | Fixed browser section transport regression passes offline; installed behavior pending |
| Registered recovery | Read/original receipt, technical check/repair/reconcile/tick | Fixed browser section transport regression passes offline; full function registry coverage pending |
| Dated business outlook evidence | `outlook.evidence.read` derives bounded original source reviews/appointments from the one admitted `records.read`; UI, private CLI, browser bridge and optional WebMCP share the SDK operation | Offline isolation/contract tests only; assigned source setup, intended-actor browser/date/keyboard acceptance and forecast authority remain separate |
| Prediction history | Shared SDK read/issue/outcome/helpfulness/original receipt; UI feedback now uses the same expected sequence and canonical hash/receipt proof | Local history only; canonical provider mutation support and evidence remain separate |
| Assigned computers/network | Technical scoped read | Actual assigned assets, timestamps, pause/access behavior |
| Source-qualified rich insights | `insights.read` uses the existing scoped readable board and preserves source/agent qualifications | Source/CLI/browser-transport tests pass; intended actor live acceptance remains parent-owned |
| Connected business records | `records.read` uses additive `portal-business-records.v1` on native/portable business routes with server-derived installation/actor scope and incomplete coverage | Real native/portable fixture and compatibility tests pass; matching client/server production rollout and intended-actor readback remain parent-owned; not complete Workspace search |
| Conversation/history/send | Existing installation service is separate; no shared typed command | Portable adapter plus explicit actor/intent/destination verification required |
| Business search | `records.search` searches only metadata in the admitted connected record snapshot | Original messages/document/report bodies and complete Workspace search are not included; intended-actor verification remains open |
| Report body/library | `reports.list` and `reports.read` retain original body hash, send date and saved-register provenance | Actual source bindings/intended-actor verification remain open; archived delivery is not a fresh send check |
| Notifications/install/quick utilities/live updates | UI/integration behavior, not business effect controls | Test producers/destinations, real-device install separately, shared bounded feed and persistent drafts |

## Directly repaired defect

Browser facade endpoint admission compared URL.pathname with route entries containing query strings. Both connections and recovery use /api/chat/portal-settings?section=... and were refused before transport. The repair compares pathname to pathname; command schemas still build fixed section and original-request parameters, actor remains in signed same-origin session, arbitrary HTTP is not exposed.

Focused regression: 29 passed across shared/portal-agent-controls.test.mjs, server/portal-operator-recovery-controls.test.mjs and packages/agent-setup/portal-control.test.mjs in the integrated source and independent product. No deployed runtime or browser acceptance is inferred.

## Closure rule

No claim of full parity until every exposed feature has a documented operation or honest explicitly unsupported state with an assigned implementation task, actor/installation isolation, effect authority, exact intent/receipt/reconciliation and actual intended destination evidence. Browser WebMCP availability must be observed rather than assumed from a test double.

## Live read-only baseline

Authenticated cloud UIAI on the existing /today view confirms the installed portalOperator bridge successfully reads both connections and recovery with the expected schemas. Native document.modelContext is absent in that browser. Therefore the source pathname fix is a regression repair in the checked source, not evidence of a current deployed outage. The initial technical-route observation preceded application readiness and is not an access-failure diagnosis. Existing access was not changed; no business actions or mutation calls were issued. Protected baseline receipt remains outside the repository.
