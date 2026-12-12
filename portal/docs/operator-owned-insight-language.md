# Business wording and operator-owned request review

This increment changes source normalization, a pure business projection and display wording. It does not start a repair, enqueue a review, classify an old request's purpose, change an original request, or prove a business outcome. The integrating installation must still mount an authorized operator reader, durable triage and actual browser verification.

## What belongs to the owner

Only a current typed owner decision, with its existing authority and source evidence, becomes an owner-decision prompt. A current typed material business consequence remains visible even while the original request's audience is unresolved. Money, legal, security and service uncertainty is not hidden by friendlier wording.

Titles, keywords, an assistant's name, a business-context string, a failed worker, a saved response or a numeric count cannot establish owner responsibility, urgency or completion. No title-only classifier is introduced.

## Protected request provenance

`normalizeRequests` constructs the following metadata from the existing protected assistant binding, never from fields in the request marker:

- `responsibility: {role: 'operator', basis: 'server-bound-assistant-request', label: <bound assistant display name>}`
- `audienceReview: {state: 'unclassified', basis: 'request-purpose-not-established'}`

The normalized summary says that a request was saved. It does not say **You asked** when the initiating person is unknown. A saved working state does not claim that an agent is currently handling it. The next step names the operating partner's review duty, not an owner configuration task.

Original request, conversation and turn references, original status and creation instant remain available for exact history and uncertain-effect reconciliation. This is a derived view, not deletion or modification of the canonical request. The existing source SQL, including its explicit turn-versus-conversation context selection, is unchanged. Missing conversation context is not by itself a reason to discard a valid business-context turn.

## Unclassified work is retained, not owner-ranked

The default business projection does not put an unclassified assistant request into owner-attention groups. This applies to request records without producer provenance too: lack of provenance cannot silently become an owner chore. Existing canonical Work/history records remain intact.

An authorized server composition may call `buildBusinessInsights` with `includeOperatorWork: true`. It then receives `operatorWork` with:

- Schema `portal-operator-work.v1` and audience-review state.
- Original normalized state/date, original request references, established responsibility where available, and unresolved effect qualification.
- Bounded retained/omitted coverage, never a completed-work count or an all-clear.
- An explicit statement that no follow-up admission, running work or business completion is being claimed.

The option defaults to false and is not exposed as a browser-selectable flag. An operator reader must be independently authorized by the parent server before requesting it. Hiding a row in a browser is not an access-control boundary.

A current typed owner decision or material business consequence bypasses this default owner-view exclusion. The original request can still need audience review; the independently established business impact must not be suppressed. Neither a dramatic title nor stale typed evidence is sufficient.

The durable operating-partner module must review this retained work using the exact original identity and source, establish its audience/purpose and reconcile possibly executed effects before any retry. This projection itself performs no dispatch, retry, classification write or business action. Until that reader and admission are wired and verified, the correct state is retained review work—not **queued** or **being checked**.

## Display helper and actual card integration

`insightAudience` is a pure helper used by `BusinessInsightCard`. It gives the business view short state wording such as **Request result not confirmed** and **Current result not confirmed**. It retains the original admitted state, source state, dates, responsibility and next step for record/operator detail. Checked-effect wording and genuine owner-decision prompts are preserved.

Producer-stamped operator responsibility permits **Operating partner follow-up**. A free-form `nextActor` display name does not. Without an established role the label is **Recorded next step**, not an instruction to the owner.

A recovery receipt can qualify acceptance or progress only when an explicit trusted binding matches all of:

1. The authenticated installation.
2. This exact insight row.
3. The assigned recovery function.
4. An established operator responsibility.
5. The matching authenticated `portal-operator-recovery.v1` read and valid original receipt/check times.

A function's deterministic probe status is not a model-agent admission. An accepted repair for a broad function is not automatically a review of every bill or client matter. Names do not bind receipts to rows. Missing, foreign, duplicate, future or contradictory receipt data fails closed as unknown, not as proof that nothing was requested. Only a matching authenticated function read can establish its explicit not-requested state. An uncertain admission is not success and does not authorize replay.

The helper shows past, dated receipt facts, not an invented current activity claim. It does not expose actor IDs, paths, credentials or proof references. The `audience` display prop is not authorization; the parent server must already have filtered the data for the caller.

## Unknown amounts remain ordinary source text

Known placeholder/non-numeric amount labels, including **Not stated**, **unknown** and **N/A**, do not become a large money display and never become zero. Their original admitted wording stays in `recordedAmount` and appears as ordinary record text. A real recorded numeric amount—including an explicit zero—remains a qualified saved amount; currency, settlement, debt or cash meaning is not guessed and amounts are not summed.

## Verification boundary

Offline tests cover metadata injection, original identity/date retention, default owner exclusion, explicit operator projection, typed consequential exceptions, original-state wording, cross-installation/function/row receipt fencing, unknown amounts and actual card rendering. These tests are not live operator admission or customer business acceptance. Follow the separate mobile QA standard for actual installation evidence.

Focused checks:

```sh
node --test server/business-insights.test.mjs app/src/lib/widgets/insight-audience.test.mjs
node --test app/src/lib/widgets/business-insights-render.test.mjs
npm run check
npm test
```

The lightweight audience tests are also registered through `tests/insight-audience.test.mjs` in the existing product offline suite. The renderer check is in-process only and disables Vite HTTP/HMR/WebSocket listeners; it does not substitute for authenticated UIAI acceptance.
