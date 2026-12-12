# Business console: source owners, schema and integration map

Reviewed November 28, 2026. This is a source/schema reconciliation, not a database migration, compiler activation, portfolio ownership claim or completed product acceptance.

## Finding

The system already has durable application records, command receipts, audit events, native work governance and execution records. The Business console currently projects only part of that information. Its missing business-to-assignment-to-decision joins are integration work; a replacement task database would duplicate the existing owners.

A reusable role profile, an assigned worker, one execution run and a verified business outcome are different objects. The graphical console must preserve those distinctions while allowing the owner to see and act on their relationships.

## Authoritative blueprint boundaries

The current upstream revision observed through the repository API was `8532ee90d7d5629c603747a7c60ec18f59c214c7`.

- [Workforce catalogue, sections 9–10 and 14](https://github.com/Startempire-Wire/agent-driven-life-business-os/blob/8532ee90d7d5629c603747a7c60ec18f59c214c7/docs/agent-os-golden-path/09-composable-ai-workforce-catalogue-and-client-assignment-matrix.md): profiles are reusable templates; assignments are private client-specific packets; execution instances are native sessions, lanes, scheduled runs or bounded jobs. Section 14.4 explicitly leaves operation-ID reconciliation to the product owners. The design catalogue does not prove deployment or grant authority.
- [Routine compiler, section 2](https://github.com/Startempire-Wire/agent-driven-life-business-os/blob/8532ee90d7d5629c603747a7c60ec18f59c214c7/SOVOS_ROUTINE_COMPILER_AND_TEMPLATE_LIBRARY.md): Template → Candidate → Blueprint → Instance → Run are separate. The instance freezes blueprint revision, owner/domain scope, assignment, operation/policy/prompt references, authority, concurrency, original-effect strategy, retry/timeout, evidence and acceptance. A later template update cannot silently mutate an accepted instance. The run remains owned by the existing execution system; the compiler does not create another run database.
- [Runtime closure plan](https://github.com/Startempire-Wire/agent-driven-life-business-os/blob/8532ee90d7d5629c603747a7c60ec18f59c214c7/docs/agent-os-golden-path/14-routine-compiler-runtime-closure-plan.md): generalized compiler closure and the supported fast path for already-authorized work are different acceptance claims.
- [Portable routine-instance schema](https://github.com/Startempire-Wire/agent-driven-life-business-os/blob/8532ee90d7d5629c603747a7c60ec18f59c214c7/contracts/operator-routine-instance.v1.schema.json): use the source-owned versioned contract rather than treating the console's template label as a compiled instance.

The inspected blueprint schema has 14 required top-level groups; `operator.routine_instance.v1` has 15. The instance JSON Schema requires `schema_version`, `instance_id`, `status`, template/blueprint references and blueprint revision, `scope`, trigger binding, supervision, compiled steps, authority/reliability bindings, acceptance, lifecycle and privacy. The current bounded assignment packet carries blueprint-aligned context, supervision, authority, reliability, acceptance, lifecycle and privacy. It explicitly leaves native routine scope/assignment references unbound, so it is not an instance satisfying the full native contract. This schema comparison is not a claim that its runtime compiler is installed.

The earlier private replication blueprint was also reconciled at the domain-model level: tenant/principal/policy, capability/connector, routine/work item/run, and effect intent/receipt/evidence are separate owners. No private deployment contents or identities are included here. Its proposal status does not supersede current typed upstream contracts.

## Storage that exists

The review inspected schema metadata in the active installation and confirmed the application database binding from both running application services. No customer rows or secret values were copied into this repository. Table counts below describe the inspected installation only, not portable schema-version promises.

| Owner | Observed persistence and useful relations | Console boundary |
| --- | --- | --- |
| Portal presentation and control | Existing bridge SQLite has 38 tables, including settings revisions/requests; board revisions/events/notes/requests; connection revisions/checks; recovery runs/audit; conversation/message records | These are genuine durable owners, not workforce/business entity tables. Settings cannot create grants. |
| Portable core setup | [core-service.mjs](../packages/agent-setup/core-service.mjs) opens separate `cms.sqlite` and `board.sqlite` stores and composes source readers | The installed bridge may host equivalent modules in one database. Do not infer identical filenames/storage topology across clients. |
| Business application | Active application SQLite has 100 tables. `client_profile`, `client_engagement`, `engagement_work_item`, deadlines/history, command receipts, source-domain review decisions/evidence and `audit_event` exist | Use existing authorized application readers/commands. Do not import the entire database or assume an administrator record is owner-visible. |
| Native work/governance | Inspected native SQLite has 77 tables, including event/snapshot reducers, Worksets, CallGraph definitions/runs/dispatch/evidence and Silent Session controls/events/runs/configuration | Workpoints and other governed objects can be reduced from event payloads; absence of a same-named SQL table is not absence of that capability. Read through the native owner, not direct portal SQL writes. |
| Bounded workforce fast path | [workforce-service.mjs](../server/workforce-service.mjs) delegates to an injected execution owner; private original intents and dispatcher manifests/receipts retain request identity | It is not a second task/worker database. The current bounded packet is a blueprint-aligned specialization, not a materialized native routine instance. |
| Business evidence/activity | [business-records-view.mjs](../server/business-records-view.mjs), [worker-activity.mjs](../shared/worker-activity.mjs) and [business-evidence.mjs](../shared/business-evidence.mjs) validate bounded source projections | JSON responses are views over source owners. Their display IDs and prose do not establish business membership, native assignment authority or accepted outcomes. |

The observed application database includes real business-process structure:

- `client_engagement`: `id`, `client_id`, service/period, `stage`, stage reason, next action and owner.
- `engagement_work_item`, deadline/history/resolution and command-receipt tables: actionable records and original command/evidence links.
- `audit_event`: actor/role, `tenant_scope_id`, `client_id`, `engagement_id`, action, target, correlation, idempotency, purpose, outcome, reason and provider receipt reference.
- Review-decision/evidence tables: source-specific identity, classification and protected-field review facts.

Those review decisions are **not automatically agent business decisions**. Their actor, authority, subject, choice and effect must be checked. Likewise `business_suspense_journal` and its lines are financial records, not a business/entity registry.

## Requirement-to-field mapping

| Required object or relation | Current fields/owner | What is still missing for the full console |
| --- | --- | --- |
| Installation → authorized principal | `installationId`, `saveScope`; server-owned actor; source/reader allowlists | Preserve actor/business scope on every join and revalidate revocation. A display filter never grants access. |
| Connected business/entity | Proposed trusted projector binding has `businesses[].id`, identity/source refs, accepted membership, relationship, actor scopes and connection state | An authenticated canonical entity/source owner must actually supply those accepted bindings. `businessLabel` and `evidence.contexts[].name` are operating-context labels, not those bindings. |
| Template/profile | `WORKFORCE_TEMPLATES` currently supplies identifier, name, description, tools, limits and boundary | Full upstream profile version, task-pack/capability references, lifetime/state posture, lineage and readiness need owner-backed compilation. A local bounded specialization is not activation of the whole upstream role. |
| Template → assignment | Current fast-path input is original `requestId`, `templateId`, `task` and optional desired outcome, acceptance criteria and source notes. Source-owned bounded packet binds supervisor/policy/limits and original execution references | Actual accepted business/domain, native assignment/workstream/work-item and native authority references remain unbound; the packet labels the native instance not materialized. |
| Assignment → execution | Fast-path output includes request/template/task, state, job reference, updated time, optional result and coverage; native owns actual session/run/dispatch | Preserve the original receipt and execution identity. Do not infer a native session, parent or admitted CallGraph from a portal request alone. |
| Worker and hierarchy | Activity has `id`, name, kind, `parentId`, status, task, observation/source; proposed roster adds assignment and business/team relations | Current activity is not an accepted role roster. Bind real parent/member/team/assignment references; one automation with several functions is not several agents. |
| Matter/work → responsible worker | Application engagement/work-item owner and proposed projector `canonicalRef`, `agentId`, `teamId`, original request/admission/run refs | Join only through source-owned accepted assignment references. A matching title or client/business name is not a join key. |
| Assignment → decision | Recorded evidence currently carries choice, remaining `nextStep`, source/date/qualification; strict projector expects decision/authority refs, choice/rationale/time, decision and effect states | A remaining step is not a rationale. Saved plans are not necessarily agent-made business decisions. Resolve the actual decision owner and authorization at decision time. |
| Decision → effect → evidence | Application audit/command receipts and native dispatch/evidence refs already exist; strict projection separates decision effect state/ref | Correlate exact source command/provider receipt and independent readback. A worker sentence saying “shipped” is not sufficient proof. |
| Execution → accepted outcome | Activity/result records preserve execution state; strict projector requires independent-source result/policy/evidence refs | Running, finished, draft returned and business outcome accepted remain distinct. Never fill missing outcomes with zero or a success badge. |
| Outcome → lesson/application | Strict projector includes lesson lifecycle, review date, applicability and exact application scope | Connect the actual learning owner. A lesson reference or stored text is not proof that learning was evaluated, approved or applied. |
| Resource limits and usage | The new `workforce.resources.read` returns measured CPU counter delta, memory/storage bytes, dispatcher slots, observation time and a validated admission decision; resource SSE reuses the existing event owner | These are native machine/dispatch capacity measurements, not per-assignment token/cost or generalized workforce budgets. Missing telemetry stays null and denies new launch. Final dispatch still performs its atomic capacity check. |
| Live updates | [portal-live-events.mjs](../server/portal-live-events.mjs) invalidates the shared page from authorized revision keys; browser uses one shared update owner | Each new source needs a stable source revision/cursor. Query time must not manufacture a change. Reconnect/revocation/unknown-source states need tests; no per-card scheduler. |
| API/CLI/WebMCP equivalence | Existing `business.portfolio.read` and workforce catalog/assign/read/cancel commands use shared controls | Broader compiler actions still require current native owner operation mapping. Do not invent operation IDs and call them installed. Native WebMCP browser support is a separate verification. |

## Portable integration path: extend readers, not competing ledgers

1. **Retain source ownership.** Keep business facts and business-effect commands in the application/provider owners; keep admitted work/session/dispatch in native execution; keep settings in the portal settings store.
2. **Resolve explicit accepted business bindings.** An installation supplies an authenticated entity/source/workforce resolver. Reuse its canonical references and authorization checks. Do not derive portfolio membership from mail, profile names or a financial row.
3. **Compile and preview an assignment packet.** Resolve the actual upstream schema and operation owners. The owner sees template version, objective, context, tools/data, bounds, acceptance and reserved actions before dispatch. UI and agent calls use the same typed request.
4. **Commit once through the existing execution owner.** Persist the original request/fingerprint before possible transmission, retain the actual admission/run receipt, and reconcile uncertainty before retry. Template edits cannot rewrite past assignments.
5. **Project a correlated reference bundle.** Connect business, assignment, execution, decision, effect, evidence and outcome references through authenticated source adapters. `buildAgentBusinessProjection` is a suitable stateless validation/projection boundary once its inputs come from those owners. The current empty default call is not that integration.
6. **Read business process details through source APIs.** Application engagements, tasks, deadlines, audit and review records already have domain rules. Use their authorized readers and per-command receipt contracts rather than browser access to SQL or a copied customer table.
7. **Update by source cursor.** Add accepted source revisions to the existing live invalidation owner, preserving original observed dates and actor checks. Keep last-known source facts visibly qualified when stale; revoked access must disappear regardless of cache freshness.
8. **Verify cross-owner joins and actual effects.** Test foreign/revoked business, wrong actor/assignment, duplicate request, interrupted dispatch, template-version drift, stale/partial evidence, result readback and real rendered navigation. A beautiful view or passing schema alone cannot close the compiler/portfolio requirement.

This path deliberately does not prescribe new database tables or migrations. If a genuinely missing authoritative relation requires persistence, extend the relevant owner under its versioned contract; do not quietly make a projection cache the new authority.

## Completion boundaries

Known current capability: durable business/application records, native work/execution owners, bounded fast-path assignment and authenticated projection adapters.

Route inspected: current repository sources, active runtime database bindings, read-only SQLite schema metadata, current native scoped reads and the pinned upstream blueprints/contracts.

Observed gap: the console has not yet joined the accepted entity/profile/assignment/decision/effect/outcome chain. Current recorded activity remains useful, but narrower than the complete Sovereign workforce console.

Completed review: schema/owner mapping and a portable integration path. No customer-data copy, database rewrite, new schedule, source-owner duplication, native authority expansion or runtime/UI change was performed by this review.


### Later bounded integration evidence

Subsequent November 28 verification resolved a real SDK-session attachment through the installed official Focusa issuer, committed the selected admitted preparation to native Context, reviewed an actual EAA-01 role revision and successfully read that Context in a bounded business assignment. The assignment preserved native source/role evidence and receipts, actual tools, model and usage. A separately tracked retained-worker test queued one direction and cancelled that same worker; queued is not consumed/applied. These advances close the specific bounded preparation route, not the accepted legal-business membership graph, generalized routine-instance compiler or independent business-outcome chain described above. Native Silent Session execution remains distinct from the verified approved SDK fallback.
