# Portable business insights: useful matters, not a wall of counters

`server/business-insights.mjs` is a pure projection of an **already authorized** `/api/chat/business` response. It does no source IO, provider/model calls, source discovery, account enrollment, actions, persistence, scheduling or deployment. Its typed actions are only source-navigation links. It is not a new CRM, task database or authority grant.

## Integration

```js
const snapshot = buildBusinessInsights({
  installationId: trustedInstallation.id,
  sourceInstallationId: trustedInstallation.id,
  business: await existingAuthorizedBusinessRead(actor),
  approvedLinkOrigins: trustedInstallation.sourceLinkOrigins,
  now: Date.now()
});
```

Do not accept `installationId`, `sourceInstallationId`, allowed origins or a replacement business response from browser input. The wrapper identity records the existing server-side source binding; it does not independently authenticate the source or prove shared hosting isolation. Explicit foreign source/record identities are rejected/omitted. No installation name, source path, account, business, assistant, industry, recipient or secret defaults exist.

The current portable feed exposes `office.items` even though its top-level `work`, `documents`, `upcoming` and `attention` collections are empty. The projection consumes actual normalized items and optional substantive legacy work notes/upcoming entries. It does not require financial account/entity qualification for nonfinancial work.

## Snapshot and cards

Return schema `portal-business-insights.v1`, `installationId`, content-hash `revision` (string), `policy`, original `sourceCheckedAt`, conservative `coverage` and six groups:

| ID | Meaning |
| --- | --- |
| `decisions` | Specific current typed owner decision, never setup or a failed background check |
| `follow-through` | Original saved requests and substantive preparation notes |
| `agenda` | Selected calendar entries; not accepted obligations or confirmed participation |
| `money` | Individual recorded bill/payment notes; no cash balance, totals or settlement inference |
| `changes` | Only typed effect-backed outcomes, with reply sent distinct from service completion |
| `review` | Documents/client records and related document references with original qualifications |

Each group has `{id,title,purpose,sourceStatus,sourceDate,checkedAt,priority,rows,emptyMessage}`. `priority` is null on empty groups. Source status is `current|recorded|stale|unknown`. Group sourceDate is the latest original visible row date, not proof every row was observed then. Original per-row times remain visible. A mixed/unknown group never becomes current because one row is current.

Rows contain `{id,title,detail,business,state:{value,label,tone},sourceState,recordedStatus,nextActor,nextStep,sourceDate,checkedAt,sourceStatus,links,priority,evidence,dates,money}`. Tones are neutral/attention/positive. `business` retains the source operating-context label, not a legal ownership inference. `sourceState`/`recordedStatus` retain the normalized record's state without interpreting its prose as completion. Original record/effect identity is preserved in evidence when supported; hashed display IDs are deterministic and installation-scoped.

The evidence object has `basis`, `businessOutcomeVerified`, `sourceRef`, `recordRef`, `effectRef`. It contains no credentials or original message body. Basis is `recorded-business-record|saved-request|source-preparation|calendar-entry|document-reference|verified-outcome|owner-decision`. Server-bound links are the only exposed navigation capabilities; no arbitrary action is generated.

`dates` retain original values and recorded/entry meaning. A converted sheet dueAt does not establish a precise clock time: its precision is `unspecified`, unless the original value is YYYY-MM-DD (`local-date`). Calendar starts are `instant`. No prose deadline parsing occurs. `money.display` is saved text, `meaning` plain wording, `kind` machine semantics; `currency`, `amountMinor` remain null and `settlementVerified` false. Do not total, convert, or relabel these amounts as available cash.

Source links require explicit approved HTTPS origins, with no embedded credentials. Local read navigation is limited to existing business routes. Foreign protocols, deceptive origins and local path traversal are rejected. Renderers should repeat safe-link validation and escape text; source content is never instructions.

## Explainable ordering, not a confidence score

`priority` is `{rank,level,reasons,dueAt,dueBasis}`. Lower rank first:

0. `decision`: typed current evidence explicitly requires an owner decision under an existing authority reference.
1. `time-sensitive`: typed current consequential record supplies a verified stated deadline within one day or already passed. The date does **not** prove an unmet obligation.
2. `needs-check`: explicit review/failure state, recorded financial record or unresolved typed consequence. A sheet's recorded date can be shown with a verification qualification, never converted to a verified deadline, debt or overdue demand.
3. `in-progress`: original saved request is working. Not a completed service.
4. `reference`: recorded information, preparation or historical outcome.

These are documented policy categories, not measured probabilities/accuracy or arbitrary activity scores. Within equal categories, verified dates (when both qualify), original source dates and deterministic IDs break ties. A source clock does not manufacture completion or renew an old date. Expired owner-decision/deadline proof leaves the underlying saved matter present for verification, never silently resolves it. Aged unresolved consequential records remain visible with their original dates.

`selectBusinessInsightPriority(snapshot,{installationId,groupId})` returns only the exact existing matching group's priority/status/dates, or null. This is not an automatic mapping to any of the 24 metric widget definitions. A board must explicitly bind real insight-card instances to their group IDs; it must not infer financial or decision urgency from a metric title/count. Recorded/stale source status remains part of any ordering admission.

## Optional future typed evidence

Current legacy source records generally lack decision/completion proof, so those groups remain honestly empty. A trusted canonical adapter may supply the following per-record extension **only after verifying its original authoritative source**:

```js
insightEvidence: {
  schema: 'business-insight-evidence.v1',
  kind: 'canonical-record', // or verified-effect
  sourceRef: 'approved-source/original-item',
  observedAt: '2026-11-26T18:00:00Z',
  validUntil: '2026-11-26T18:05:00Z',
  consequence: 'financial', // legal/security/service-interruption/direct-client
  nextActorRole: 'owner',
  nextActor: 'Business owner',
  decision: {required:true,authorityRef:'existing-delegation/exception',prompt:'Choose the approved service option.'},
  deadline: {kind:'stated-due-date',at:'2026-11-27',verified:true}
}
```

For effect evidence, `kind:'verified-effect'` plus `outcome:{state:'completed'|'reply-sent'|'recorded',verified:true,reference:'original-effect-ref',establishedAt:originalDate}` is required. A loose `businessOutcomeVerified:true`, `status:'complete'`, keyword or report paragraph cannot establish it. The pure projector validates structure, not the provider receipt itself; only an already authoritative adapter may populate this extension. Browser/agent commentary must never set these proof fields.

## Limits and honest absences

- Does not read or parse reports. A verified sent report is a dated archive; a future typed report sidecar must preserve original source refs/cutoff/body hash before insights can reuse its claims. No historical report becomes a live task, deadline or balance.
- Existing source has no complete canonical case/decision/outcome stream, so this does not manufacture those features.
- Does not convert preparation-source delays into owner tasks. Technical repair stays with the operating partner; existing `attention`/health counters are not business decision authority.
- No account-by-account cash, currency or settlement join; no aggregated money metrics or forecasts.
- Exact office-item IDs deduplicate. Exact admitted source links suppress repeated legacy work-note presentation. Similar titles alone never merge unrelated matters. Unlinked duplicate claims remain distinct because their canonical relationship is unknown.
- Source collections and output are bounded:160 office rows,30 work groups of112 notes,100 document references,30 calendar entries,100 source metadata records; default120 output rows, maximum240. `coverage.complete` is always false: a connected response cannot prove all business obligations are covered. Output truncation is explicitly counted in `coverage.omitted`; unknown input kinds/foreign office rows are counted in `skipped`.
- No current-status claim for a missing source check or unavailable original date; no “all clear” from empty groups.

## Verification

`node --test server/business-insights.test.mjs` exercises actual generic tracker/request normalization, scope isolation, stale retention, original dates, recorded versus verified deadlines, typed decision/effect fencing, reply-versus-completion, useful preparation content, duplicate suppression, agenda qualifications, links/traversal, deterministic IDs/clock behavior and bounded/empty states. Tests use offline fixtures only and perform no business-source IO or mutations.
