# Read-only native workforce sources

The Workforce catalog accepts an optional trusted server-side `readSupplementalActivity` reader. This is a projection of an existing execution owner, not a worker registry, dispatch API or substitute for native worker control.

## Portable contract

- `createNativeCodexActivityReader(binding)` is a provider-specific adapter behind the existing actor/installation/save-scope-qualified `portal-worker-activity.v1` contract.
- Installation identity, allowed viewers, source session key, agent identity, database paths, exact table-schema fingerprints and non-sensitive task descriptions are injected. No home-directory discovery, default database version, tenant, site, account, host or parent thread is hard-coded in product code.
- The current session generation must match its native owner binding. Each child must agree in both the native parent edge and source relationship. A new conversation generation cannot inherit another parent's workers.
- Databases open read-only. Queries select only identity, parent edges, turn status and timestamps. They never select prompts, tool arguments, transcript bodies, messages or credentials.
- Missing/disabled/non-matching providers, unavailable paths, schema drift or failed scope checks yield unavailable activity, not placeholder workers or a synthetic success. Stale in-progress activity becomes unknown. A finished native turn is not proof of a verified business outcome.
- The projection reports source-confirmed status only. Item type does not establish the worker's detailed current phase.
- Catalog reads preserve existing dispatcher-owned assignments and append read-only source workspaces. The projection never creates assignments, reservations, sessions, grants or schedules. Native steering/cancellation remains with the original native owner.
- Optional reviewed artifact links use the existing `WorkTarget` contract: safe HTTPS navigation, explicit protected/public visibility, source reference and observed time. Installation configuration supplies the actual artifact; neither its location nor a reviewed snapshot count is inferred from task text. A link never creates sharing, changes native state or establishes completed work.

## Source and display limits

The read-only activity contract currently carries last-observed time, not a start timestamp. Existing assignment-specific start, tools, limits and control panels must remain unreported for these sources; do not forge an assignment to populate them. A future typed source extension and frontend mapping must be implemented together before claiming those fields.

Capacity belongs to the configured dispatch owner. Native metadata provides no slot capacity or token budget and must not be blended into that counter. Each installation must explain the counter's scope in its interface. Time displays must label the configured zone; formatter acceptance is a separate frontend requirement.

## Verification

Focused tests exercise two independent installations and the actual scoped core HTTP catalog, schema drift, absent/non-matching providers, foreign actors/installations/parents, generation replacement, stale status, preservation of old assignments and private-content exclusion. Native metadata fixtures are synthetic, portable and credential-free. Live browser acceptance is recorded separately by the installation; API success alone is not rendering proof.
