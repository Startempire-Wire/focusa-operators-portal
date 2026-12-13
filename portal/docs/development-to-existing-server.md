# Developing features and returning them to an existing server

This repository is the reusable functional product. An installation supplies its
own identity, source owners, trust, accounts, paths and secret providers. None of
those values belongs in a feature branch, example binding, build fixture or ZIP.

## 1. Work from committed source

Use current `main`, not the earlier immutable `v0.2.0-dev.1` tag. Pin the resolved
commit and develop on a feature branch. Run:

```sh
npm ci --prefix app --ignore-scripts
npm test
npm run test:ui
npm run check
npm run build
npm run test:parity
```

After committing the reviewed source, `npm run verify:repository` checks a clean
tree and the committed file hashes in the dated source audit. That audit is a
snapshot, not automatic proof that a future server still runs the same files.
When changing a mapped implementation, review and refresh its ledger hash too.

## 2. Retain the private composition, not private code forks

`PortalApplication({mode:'full', ...options})` composes conversations, Team,
records and the shared product owners. `mode:'core'` selects the standalone core;
it is not a replacement for the full conversation runtime. Both listen only on
loopback. The frontend static artifact is built separately in `app/build`.

The installation's protected startup module constructs the options and imports
the pinned product entrypoint. Its only product-specific startup is:

```js
// options comes from the installation's protected composition and credential providers.
const app = new PortalApplication({mode:'full', ...options});
await app.start();
// The existing service owner calls app.close() on an orderly stop.
```

Do not start another service or scheduler merely to inspect a feature. Connect
to the **existing** source/dispatch/runtime owners through injected adapters:

| Boundary | Product seam / required installation input |
| --- | --- |
| Portal identity, actor/source scope, settings and private state | `portalCoreConfig`, `portalSettings`, explicit database paths and existing actor lists |
| Native chat and retained Team transport | Explicit loopback gateway credentials, native session bindings, `piDispatch`, records/ingestion bindings |
| Business records, references, reports and context | `businessSnapshotReader`, `reportReader`, `referenceReader`, `PortalContextProvider`, `SourceRegisterReader` |
| Historical report-to-library publication | Optional Python `SentReportPublisher`; the existing source owner supplies verified sent evidence and explicit storage/audience/title policy. No new sender or scheduler. |
| Network, predictions and routines | `networkSnapshotReader`, `predictionReader`, `routineJobsReader`; no ambient account/source discovery |
| Workforce | `BoundedWorkforceDispatcher` plus the installation adapters, existing dispatch owner and exact native scope/policies |
| Calendar and notifications | `calendarReader`/`calendarConfigurationFactory`, `notificationFactory`, qualified source evidence and assigned producers |
| Legacy office transition detection | `OfficeTransitionAdapter` with an explicitly supplied source-owner relevance classifier; never a bundled customer classifier |
| Release updates | `subscribeDeployment`, `closeDeployment`, immutable version descriptor and the existing release pointer owner |
| Protected HTTP transport | `deployment/access-edge.mjs`, installation-bound Access issuer/audience/principals, origin custody and technical-asset inventory |

An existing unbound conversation database is deliberately rejected. Review its
identity and schema migration against a protected copy; do not point a test
runtime at the live database or silently reinitialize it. Preserve original
requests, receipts, uncertain outcomes, records and recovery fences.

## 3. Protected hosting is a complete chain

`deployment/access-edge.mjs` retains the reusable signed-identity verification,
technical/Team separation, scoped proxy headers, allowed write routes, streamed
responses, manifest routing and no-store behavior. It contains no principal,
issuer, origin, credential or deployment default. Its empty Wrangler example
cannot authenticate a user. Bindings are read from the protected environment:

- `PUBLIC_ORIGIN`, `ORIGIN`, `ORIGIN_PREFIX`: exact installation HTTPS routing.
- `ACCESS_ISSUER`, `ACCESS_AUDIENCE`: the actual assigned Access application.
- `PRINCIPAL_BINDINGS`: explicit JSON rows `{kind:'email'|'service', subject,
  actor, technical:boolean, team:boolean}`; never infer grants from a public profile.
- `TECHNICAL_ASSET_PATHS`: exact private-reference/technical bundle paths from
  the selected frontend **and any retained legacy assets**. An empty list does
  not establish that a legacy release has no technical material.
- `ORIGIN_AUTH_SECRET`: secret binding, never source/vars or a browser response.

The origin guard must authenticate `x-portal-origin-auth` before forwarding
`x-portal-actor` and `x-portal-surface`. It then supplies the separately protected
`x-portal-bridge-secret` to the loopback runtime. The browser cannot choose these
identities. If the existing installation uses a predecessor header convention,
its reviewed private transport mapping must translate it at that trusted
boundary. Replacing only the Node entrypoint or only the edge is **not** a
compatible deployment. Keep the Access application and origin guard intact.

Cloudflare references: [JWT verification](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
and [Workers practices](https://developers.cloudflare.com/workers/best-practices/).

## 4. Review and switch a candidate separately

Prepare an immutable candidate from the exact reviewed commit; retain its source
hashes, dependency lock, static-file hashes and private binding revision. Use
disposable state for source tests and separately admitted staging bindings for
installation checks. Verify the intended actors, full API chains, all routes,
existing conversations/records, native owners, SSE, technical-asset denial,
branding, PWA descriptor and restoration path before a live switch.

The historical frontend is an accumulation of retained overlays. The source
audit does not prove byte-identical reconstruction of those old bundles. The
new reusable edge and integration corrections are source-tested, not deployed
or certified against a production replacement. Formal primary-UIAI and Engineer
acceptance remain distinct gates. A feature commit does not authorize a
deployment or changing permissions, credentials, schedules or native authority.

Once the particular release is authorized, the existing deployment owner—not a
new timer or exported customer script—backs up protected state, performs the
reviewed migration, switches the appropriate release/service pointers, verifies
the resulting intended-user behavior and retains the exact rollback. This
source reconciliation performs none of those live actions.
