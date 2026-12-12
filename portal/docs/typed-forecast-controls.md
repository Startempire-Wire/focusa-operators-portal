# Typed forecast history controls

This is a local, installation-scoped history. It does not issue canonical Focusa writes, transfer financial authority, or turn reviewer assessments into independent verification.

## Shared actions

Authenticated API, private CLI, browser SDK/bridge and optional feature-detected WebMCP reuse one command catalog:

| Command | Required input |
| --- | --- |
| `predictions.read` | `{}` |
| `predictions.request.read` | `{requestId}` |
| `predictions.issue` | `{expectedSequence,requestId,input}` |
| `predictions.outcome` | `{expectedSequence,requestId,predictionId,input}` |
| `predictions.helpfulness` | `{expectedSequence,requestId,predictionId,input}` |

The write endpoint remains `POST /api/chat/predictions`; body `operation` is `issue`, `outcome` or `helpfulness`. Only an original request reference is accepted by `GET ?requestId=`. All source/project/actor/installation bindings remain trusted server configuration, not request fields. The private CLI takes only the existing approved configuration file and private input-file references; no secret value enters command arguments.

Issuance input requires a stable forecast/series ID, version, specific target, future check date, explicit probability, recommended action, explanation and dated source references. A later version must name the previous version in `replacesId`; it cannot overwrite it. Outcome input retains `yes`, `no`, `not-clear` or `disputed`, summary, observed date and dated evidence. Helpfulness accepts an owner rating 1–5 and optional comment. Types are exported by `shared/portal-agent-controls.d.mts`; full machine schemas are in the catalog.

Authors may issue forecasts. Owners and explicitly assigned outcome actors may record outcomes. **Only the signed-in owner may rate usefulness.** An agent cannot choose an owner role, impersonate an owner, or count its own rating as the owner's opinion. Schema availability is not permission. Both client preflight and server role checks apply.

## Durable proof and compatibility

The existing immutable hash stays exactly `SHA256(canonical({kind,predictionId,input}))`. No historical rows, hashes, event payloads, timestamps or request IDs are rewritten. Every mutation response and original-request read now adds:

```js
requestReceipt: {
  requestId, kind, predictionId, requestHash,
  saveScope, installationId, previousSequence, appliedSequence
}
```

`saveScope` is the existing hash of installation, protected source scope and authenticated actor. `appliedSequence` comes from the original durable request row, even after later history exists. `previousSequence` is that original sequence minus one under the existing serialized contiguous append contract; it describes the actual predecessor, not a claim that an old caller supplied a compare-and-save condition. Original receipt fields and top-level `appliedSequence`, `duplicate`, history and cursor remain available. Original reads are actor- and installation-scoped; another actor or office cannot claim that request as its own.

New typed writes require `expectedSequence` from the last history read. The server checks this inside the same append transaction, before insertion. An original duplicate is checked against its original predecessor, not today's cursor. For compatibility, earlier direct API/UI clients may omit `expectedSequence`; that path keeps its previous serialized append behavior rather than acquiring an invented historical CAS value. Optional direct API compare-and-save must be a non-negative integer.

The SDK confirms an effect only after independently reading a receipt matching original input hash, actor save scope, installation, kind, forecast ID and exact original sequence. Current cursor is not an original receipt. It privately retains transformed intent before sending, fences unknown same/new references, and never automatically retries an uncertain POST. Missing/foreign/changed-hash receipts remain uncertain. A definite API rejection is classified rejected only after checking that no matching original effect exists. Restarted private CLI clients reuse the same original journal.

Reviewer-recorded outcomes are explicitly `reviewer-recorded-outcome`. Owner opinions remain `owner-opinion-not-accuracy`. Existing derived probability-error scoring retains its qualification that it is not independent provider verification. This increment does not add an objective-evaluation execution service, financial action or provider write.

## Assigned card ordering

`board.order.set` now admits the existing narrower server rule: a partial assigned partner may rearrange exactly its assigned card IDs when the board is already manual. It cannot switch global order mode, move another partner's slots or expand its assignments. Complete-board operators and owners keep their existing authority. The same revision/original-request receipt is used.

## Scope of verification

Synthetic offline/local-loopback tests cover two installations, original stored hashes, durable database reopening, original receipts after later events, exact sequence conflicts, roles, no/foreign/forged receipts, same-reference different intent, lost responses, restart-safe private journals, actual CLI entry points, browser bridge/optional WebMCP registration and assigned-slot ordering. They do not prove a customer's provider connection or any newly completed business outcome.

## Actor-bound UI reconciliation correction

The forecast UI no longer posts a separate raw feedback body. It calls `predictions.read` and `predictions.helpfulness` through the identity-bound page facade with the checked `expectedSequence`; the canonical SDK owns its journal, CAS, dispatch and exact original receipt proof. UI success requires `state:confirmed`, not a similar rating or applied sequence alone. `confirmPredictionControlReceipt` is the one proof function shared by SDK and read-only legacy-pointer reconciliation. Existing `portal-forecast-original/` references stay scoped and preserved; uncertain effects are never resubmitted under a new ID. Denial, malformed identity, same-installation scope drift and ended facades clear earlier forecast/source displays. Provider-local history and canonical Focusa authority remain separate. See [actor-bound controls](actor-bound-agent-controls-20261127.md).
