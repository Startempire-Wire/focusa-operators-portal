# Connected worker activity

`business.portfolio.read` returns `activity` from the same authenticated business-record reader used by the API, CLI and browser/WebMCP adapters. This is execution information, not a business-portfolio membership, permission, authority or completion claim.

The installation supplies `readActivity({actor, installationId, saveScope})` to `createBusinessRecordsReader`. It runs only after the existing actor authorization succeeds. Source descriptors, paths and credentials belong to the installation; the neutral product has no default customer, account or source root. Source failure leaves the other business records usable and returns an unavailable empty activity envelope. A foreign scope, unexpected worker field, invalid state or unresolved parent relation is rejected.

The bounded `portal-worker-activity.v1` envelope has `installationId`, `saveScope`, `state`, `checkedAt`, `workers`, `sourceLabel` and `coverage`. Each worker has `id`, `name`, `kind`, `parentId`, `status`, `task`, optional `businessLabel`, `observedAt` and `sourceLabel`. Original observation dates are retained. A source adapter must enforce its actual lease/heartbeat freshness; opening the page cannot freshen a stale running claim.

Show a section only when its source is connected and contains useful content. Automatically re-read approved sources through existing page refresh/event behavior, without making a new registry, schedule or worker. Preserve configured labels/order/visibility and retain an explicit unknown state for a formerly connected source that becomes stale. Settings are presentation, never source authorization.

Focused checks: `node --test tests/worker-activity.test.mjs tests/read-control-validation.test.mjs`. They verify denied actors do not invoke the source, server-bound scopes survive the shared operation, foreign/malformed activity fails closed, and source failures preserve other records.
