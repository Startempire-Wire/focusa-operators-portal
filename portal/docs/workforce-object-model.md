# Portable workforce object model

The product's workforce operation owners are exported ES classes. Constructors receive the existing installation's readers, transport, journal, authorization policy, clock and source bindings. They do not discover an account, infer a tenant, enroll a host, create a scheduler or start a worker on construction.

| Object | Instance-owned responsibilities | Existing compatibility entrypoint |
| --- | --- | --- |
| `WorkforceService` | Actor/installation-qualified catalog, diagnostics, capacity, assignment and original-effect reconciliation | `createWorkforceService()` |
| `WorkforceResourceReader` | On-demand sampling, previous CPU counters, cached snapshot and shared in-flight read | `createWorkforceResourceReader()` returns its bound `read` method |
| `NativeCodexActivityReader` | Immutable captured viewer/path/schema/generation bindings and read-only native metadata projection | `createNativeCodexActivityReader()` returns its bound `read` method |
| `FocusaNativeTransport` | Loopback-only route admission, headers and native transport | `createFocusaNativeTransport()` returns its bound `request` method |
| `NativeWorkforceAdapter` | Exact native session/run operations through injected canonical owners and original-attempt journal | `createNativeWorkforceAdapter()` |
| `NativeWorkforceDiagnostics` | Exact scoped native reads and selected-worker diagnostics; no runtime-health substitution for worker verification | `createNativeWorkforceDiagnostics()` returns its bound `read` method |
| `WorkerSessionControls` | Original control receipts in an explicitly selected existing job directory, uncertain-delivery fencing and retained-session steering | `createWorkerSessionControls()` |
| `VerifiedNativeOwnerClient` | Safe native rejection metadata and transport result verification | `verifiedNativeOwnerRequest()` returns its bound `request` method |
| `NativeBusinessBootstrap` | Source-qualified attachment issue, Context/Role preparation with an explicit source-owned reviewer, and exact assigned-context tool construction | `issueNativeSdkAttachment()`, `nativeAssignedContextTools()`; old grounding delegates through named `legacyGroundNativeBusinessRole()` |
| `NativeSessionConfigBuilder` | Explicit captured model/credential-profile and resource policy, exact-model/no-fallback configuration values | `boundedNativeSessionConfig()` delegates through named `legacyBoundedNativeSessionConfig()` |

Factories and previous named functions delegate to these objects rather than retaining a second implementation. The instance owns state/dependencies; the compatibility layer is not another task/authority registry. Pure DTO validation, deterministic workforce/work-target projections, schema fingerprints remain pure functions. Session configuration values are built by the explicit-policy configuration object. They have no mutable service state to encapsulate.

## Composition

```js
import {WorkforceService} from '../server/workforce-service.mjs';
import {NativeCodexActivityReader} from '../server/native-codex-worker-source.mjs';

const activity = new NativeCodexActivityReader(protectedInstallationBinding);
const workforce = new WorkforceService({
  installationId,
  canAssign: actor => authorization.canAssign(actor),
  dispatch: request => existingExecutionOwner.execute(request),
  readSupplementalActivity: context => activity.read(context),
  readResources: context => installedResourceOwner.read(context)
});

const catalog = await workforce.execute(authenticatedActor, {operation: 'catalog'});
```

All values in this example are installation injections, not bundled identities, customer records, credentials or authority. The execution owner's original-request and resource admission still control dispatch. Discovery reads remain read-only; a finished native turn is not an accepted business outcome.

## Isolation and compatibility

- Each service captures its own dependencies. Resource sample/cache/in-flight state never resides in a module-global singleton.
- The metadata reader snapshots value bindings at construction so later mutation of the caller's viewer list cannot widen an existing reader's audience. Databases open read-only and exact schema digests and parent/generation relationships remain required.
- Existing object-returning factory methods are bound to their instance so established callback consumers do not lose their receiver.
- Existing journals and canonical native Context/Role/session owners retain authoritative state. This refactor adds no worker database, grants, new execution route or provider/model fallback.
- New portable session builders require an injected model/credential-profile and resource policy; new native role preparation requires a source-owned reviewer reference. No implicit client, reviewer, model or credential profile is supplied by the generic class. The old fixed model and reviewer survive only in explicitly named `LEGACY_BOUNDED_NATIVE_SESSION_POLICY` / `LEGACY_NATIVE_BUSINESS_REVIEWER` compatibility entrypoints; legacy aliases are deprecated, not portable defaults. Configuration construction grants no new entitlement or operational permission.
- The pre-existing bounded configuration profile remains a bounded lane, not a universal workforce compiler or standing staff lifecycle. Generic service injection is not proof of an admitted native role or completed execution.

## Verification

`server/workforce-object-model.test.mjs` exercises two independent service scopes, resource sampling/cache concurrency isolation, same-ID uncertain native attempts across separate journals, independent control directories with non-replayed uncertain steering, native route denial, unbound source behavior, explicit model/resource/reviewer isolation, immutable metadata bindings and exact-worker diagnostic limits. Existing native source tests additionally exercise two synthetic SQLite-backed installations, schema drift, wrong parent/generation, actor denial and private-content exclusion.

All verification is offline and uses neutral fixtures. It does not launch native workers, connect providers, exercise a real customer installation or establish browser acceptance.
