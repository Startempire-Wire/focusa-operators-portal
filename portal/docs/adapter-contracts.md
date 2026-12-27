# Explicit adapter contracts

Adapters are trusted server composition. Owner/browser forms never submit executable paths, source roots, accounts, actor membership, credential values or proof overrides. Every installation has its own protected roots, source markers, state and access enrollment.

## Standalone composition

`startCoreService` accepts the existing reviewed bundle/state/origin parameters, plus explicit injected capabilities. This source extraction did not invoke customer setup, provisioning or deployment.

- `sourceOptions`: validated business binding plus bounded existing local readers, including injected readSheet. There is no provider default. Foreign installation/account/actor responses fail closed.
- `businessSnapshotReader({installationId,actor})`: returns exactly the assigned `{installationId,actor,business}` envelope. The wrapper rejects a foreign envelope and never falls back to another reader. Without it, the existing portable feed is used; without a binding, it is disconnected.
- `sourceLinkOrigins`: approved HTTPS origins only. These permit safe navigation, not source discovery or actions.
- `routineJobsReader({installationId})`: explicitly assigned bounded job metadata. Native binary/store discovery is refused by the standalone wrapper. `coreOptions.routineCatalog` declares logical routines, assigned job IDs, source/option IDs and bounded caching.
- `coreOptions.officeCardSources`: explicit bindings for saved custody, document-matching receipts and published-report counts. Each retains marker/account/source-date qualification. The report-count reader does not implement a report-body service.
- `coreOptions.connections`: approvedSources, defaults and agentBindings, using the shared exact connection service contract. Only registered source/option/card combinations can be selected; no arbitrary URL/account/credential fields.
- `operatorDispatch(request)`: optional injected assigned operating-partner route. Its receipt records accepted/uncertain admission; it cannot declare a business source repaired. The exact approved source probe establishes connection state. No customer effect follows from metadata routing.
- `settingsOperators`: explicit already-bound actors permitted to edit presentation. This does not grant financial, conversation, source or global administrative authority.
- `coreOptions.businessOutlook`: qualified dated typed input binding, separate from prediction history. No mixed email-to-bank conversion or manually invented forecast inputs.
- `networkSnapshotReader`: mandatory injected read when network assignments are enabled. The wrapper does not enumerate machines by default.

Only JSON-shaped config is cloned. Executable transports are injected functions, not functions posted from a form. Missing/orphan transports and identities fail closed. All capability state is distinct from a real business outcome.

## Focusa

The existing explicit scope contains project identity, root fingerprint and workstream continuity. An approved reader returns canonical bounded scoped records. `governance-read-proof.mjs` verifies supplied original read/binding receipts; it cannot establish that an untrusted caller actually executed them. Local forecast history and subjective usefulness ratings remain distinct from canonical Focusa writes. No forecast write or project selection is implicit.

## UIAI

Use the assigned cloud engine through an explicit adapter. `planUiAiReadChecks` plans health/browser-health reads only; health is not actual page rendering. Real verification needs the approved authenticated browser/session, phone/middle-width/desktop views and interaction evidence. No Windows endpoint, remote wake or second browser is a default.

## Full-runtime adapters and return deployment

Generic conversation/history/send, business records/search, retained Team and
report-body/library implementations are included. Their installation-owned
readers, authority and transports are explicit inputs; an empty source instance
is not a connected business office. See `server/chat-server.mjs`,
`server/source-owner-adapters.mjs` and `shared/portal-extended-controls.mjs`.

The full runtime also accepts injected `networkSnapshotReader`,
`predictionReader` and `routineJobsReader`; the standalone core already exposes
these owners. The narrow system capability/read chain is shared rather than
substituted with general health metadata. See
[development and existing-server integration](development-to-existing-server.md)
for protected edge/header, state migration and release boundaries.
