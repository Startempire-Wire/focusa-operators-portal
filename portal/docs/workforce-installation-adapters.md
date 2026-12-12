# Portable workforce installation adapters

This source increment accounts for the reusable behavior previously supplied by separate installation wrappers. It does **not** bundle an installation's configuration, accounts, actor/delegation maps, job identifiers, customer records, source paths, model credentials, source-root grants or attachment identity. No constructor starts work, enrolls an account, adds a schedule or discovers a user's home directory.

The concrete implementations are exported from `server/workforce-installation-adapters.mjs`. Every adapter receives a `WorkforceInstallationScope` whose `authorize` callback belongs to the existing installation authorization owner. The adapter verifies the requested installation and actor **before** invoking a data, runtime or native-source reader. These scopes project existing authority; they are not a permission database.

## Source-to-product behavior map

The original filenames below identify behavior for source comparison, not files to copy into a new client installation.

| Previously installation-supplied source | Portable object / retained behavior |
| --- | --- |
| `installed-workforce-contexts.mjs` | `WorkforceContextPreparationAdapter`: exact registry/manifest hash, configured schema and owner checks; admitted program/job join; preparation and publication/source-read/effect receipt qualification; current/stale context metadata; bounded private source packet; original source dates, privacy cleanup and explicit non-ownership relationship |
| `installed-workforce-readiness.mjs` | `WorkforceReadinessAdapter`: exact injected SDK auth/model check without model-network discovery; native health/model/project/schema/adapter prerequisites; independent actor-qualified cache; quietly omitted unavailable templates; prerequisite availability never relabelled as native execution |
| `installed-worker-activity.mjs` | `ConnectedWorkerActivityAdapter`: source-bound automation lease projection; original assignment identity/dispatch-owner/delegation join; exact manifest/job matching; stale queued/running work becomes unknown; native activity composition without a second registry |
| `installed-business-evidence.mjs` | `RecordedBusinessEvidenceAdapter`: native canonical plan scope and verification hooks; scoped worker receipts and delivery history; bounded deduplication; original observation dates and recorded-only qualifications; context is not legal ownership and worker-recorded delivery is not verified business completion |
| `installed-work-targets.mjs` | `ApprovedWorkTargetsAdapter`: constructor-bound approved surfaces plus independent scheduler/spec/source proof; original proof date/reference; no URL inference from tasks, names or worker prose; business preparations receive only source-derived descriptions unless an approved target exists |
| `installed-worker-diagnostics.mjs` | `SelectedWorkerDiagnosticsAdapter`: exact original assignment/job/attachment; native Context and approved role-revision readback; actual source-tool completion receipt **and** SDK tool event; SDK target separate from Silent Session target; no global health substituted for a selected worker |
| `installed-native-business-worker.mjs` | `NativeBusinessWorkerPreparationAdapter` and `PreparedNativeBusinessWorker`: verified primary-not-started fence, original actor-to-owner mapping, selected source/profile, actual native attachment/Context/Role preparation, exact-policy preflight, software-emitted context tools and per-result source-read state. No Silent Session create/start occurs in this preparation owner |
| `installed-native-codex-worker-activity.mjs` | `ProtectedNativeActivityAdapter`: direct trusted binding injection, or a protected loader with owner/mode/size/scope proof; native reader invoked only after scope/custody verification; existing read-only schema/parent/generation fences retained; capacity caption stays separate from native metadata |
| `installed-workforce-resources.mjs` | `WorkforceCapacityAdapter`: authorized composition of `WorkforceResourceReader` with the existing installed dispatch-capacity owner; explicit disk/sampling policy, no new slot counter or reservation |
| `installed-workforce-diagnostics.mjs` | `WorkforceDiagnosticsAdapter`: injected native scope/transport and selected-worker owner, fixed GET-only native diagnostic route admission; reuses `NativeWorkforceDiagnostics` rather than a replacement diagnostic authority |

## Injection and source contracts

### Shared scope

```js
const scope = new WorkforceInstallationScope({
  installationId,
  authorize: ({actor, installationId}) => authority.canReadWorkers(actor, installationId)
});
```

`installationId` and `authority` are actual installation bindings, not product defaults. Data callbacks receive the authorized request context; any lower-level provider permissions remain controlling.

### Source preparation

`WorkforceContextPreparationAdapter` receives:

- `ownerRef`, `contracts.manifestSchema`, `contracts.preparationSchema`, `executionHost` and optional approved `sourceFactKeys`;
- `readRegistry(context)` returning bounded original JSON text; its SHA256 must match `readManifest(context).config_sha256`;
- `templateReferenceId(reference)` to read the actual declared profile identity, `qualifyManifest(manifest, config, context)` to verify the source owner's declared admission/claim semantics, and `admitPrograms(config, context)` from that canonical admission owner;
- `declarationKey(program)`, `readJobDeclarations(context)` and `readPreparation(context)` for the existing scheduler and saved preparation envelope;
- `sourceReferences({row, ...context})` returning the exact `programRef` and `sourceRefs` used only in the assigned private packet.

The adapter itself performs the concrete program/business/owner/schema/enabled-host join, verifies prepared/published/current-source-read/zero-external-effect receipts, rejects future source dates and emits explicit stale state. It does not accept caller-selected business ownership or automatically attach an entire business archive. `.resolve()` also requires the chosen template to appear in the admitted program's template references.

### Targets, activity and recorded work

`ApprovedWorkTargetsAdapter.bindings` is the source-owned allowlist of surface metadata, selected by `sourceKind` and `role`. `readProof` and `verifyProof` reconcile the actual scheduler/specification/source binding. The proof supplies its installation, original `observedAt` and exact `sourceRef`; target URLs themselves come only from the injected catalogue. A supplied expiry is enforced. Arbitrary URLs in worker prose cannot enter this path.

`ConnectedWorkerActivityAdapter` receives declared automation descriptors/readers, `readIntents`, `readManifest`, `readJob`, optional native activity/approved target readers, and explicit `dispatchOwners`, `delegations`, `executionHost` and freshness windows. Existing job IDs are derived only from immutable original identity according to the existing dispatcher contract. Optional filesystem `fileKey` proof is checked when supplied by the source loader. No directory is discovered or copied by the generic adapter.

`RecordedBusinessEvidenceAdapter` receives `planBinding`, `contextBinding` and scoped record/event readers. Receipt envelopes and history events must carry the exact injected installation identity, and `verifySource` must independently qualify their source. Source loaders for legacy records may attach this scope only after verifying their canonical source location and authorization; they must never guess a business join. Native plans require exact configured project/continuity/subpath, current canonical identity and actual verification hooks. Plan caching is actor-qualified.

### Runtime readiness and native business preparation

`WorkforceReadinessAdapter` receives an explicit `{provider, model, authType}` policy, approved document/business template IDs, a runtime factory, native read transport, exact project root and installed-adapter proof checker. The runtime factory is invoked with model network discovery and refresh-on-create disabled. Its result is only prerequisite readiness. The actual execution owner still performs fresh authority, capacity, exact-model and start admission.

`NativeBusinessWorkerPreparationAdapter` requires:

- exact source-owned `executionScope`, `reviewerRef`, `issuerVersion`, templates and `sessionPolicy`;
- canonical `resolveContext`, `ownerForActor`, native request transport and installed attachment issuer;
- `verifyPrimaryProof(primary, request)` in addition to explicit `confirmedNotStarted === true` and no unknown outcome.

Missing, uncertain or wrong original-primary proof fails **before** reading context or issuing an attachment. Accepted preparation uses the existing `NativeBusinessBootstrap` and explicit `NativeSessionConfigBuilder`, retains native receipts, rechecks native preflight and builds actual assigned-source tools. The result owns source-read tracking and remains a preparation object. Its native metadata explicitly has no Silent Session/run ID and states that native execution is unverified.

### Protected metadata, diagnostics and capacity

`ProtectedNativeActivityAdapter` either receives `trustedBinding` directly from trusted server composition, or requires a `loadBinding`/`verifyBindingProof` pair. Loaded custody proof must establish verified ownership, mode `0600`, a positive bounded byte count (at most 30,000), exact scope and successful independent proof verification. Failure yields unavailable native activity, not a synthetic worker or a home-directory search.

`SelectedWorkerDiagnosticsAdapter` reads only the original dispatcher assignment and verified retained job, then checks the exact attachment, source, role revision, native source-read receipt and actual SDK tool event. The configured `verifyJob` must match the source job/immutable dispatch identity. Merely having a draft, model confirmation, a created native timestamp or a general service-health result cannot supply missing source/worker proof.

`WorkforceCapacityAdapter` receives the existing capacity reader and explicit resource options. `WorkforceDiagnosticsAdapter` receives an exact native scope and source transports; only its native owner's declared GET paths are admitted. Both authorize the actor before source access.

## Integration

Bind the adapters' methods to the already existing core injection points:

```js
const workforce = new WorkforceService({
  installationId,
  canAssign: actor => authority.canAssign(actor),
  dispatch: request => existingDispatcher.execute(request),
  readContexts: contexts.read,
  resolveContext: contexts.resolve,
  readReadiness: readiness.read,
  readDiagnostics: diagnostics.read,
  readResources: capacity.read,
  readSupplementalActivity: activity.read
});
```

Readers are asynchronous. Consumers of `ApprovedWorkTargetsAdapter.read` must await its result, including existing dispatch-status projection. These are trusted server bindings, never operations that let browser text select source roots, policy, actors, credentials or tools.

## Verification and remaining boundaries

The offline tests cover two unrelated installations, registry/source mismatch, stale preparation/activity, denied actors before data reads, ignored prose URLs, exact source-bound destinations, explicit runtime-policy/cache isolation, exact SDK worker source/role/tool joins, absent or uncertain primary-start proof, actual native preparation sequencing, source-read state isolation, protected metadata custody, and existing resource/diagnostic-owner composition.

Tests use neutral in-memory source fixtures and injected native-owner responses. They do not connect providers, launch native workers, verify live customer output, activate a new installation or close the generalized workforce compiler/native execution acceptance gaps. Configuration and canonical source enrollment remain the installation's responsibility, not bundled customer defaults.
