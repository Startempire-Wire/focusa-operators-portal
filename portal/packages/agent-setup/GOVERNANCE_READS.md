# Explicit Focusa and UIAI setup read checks

These are **pure helpers**, not a background worker, project bootstrap, provider client or new schedule. Focusa and UIAI can be part of the reusable operating standard without inheriting another customer's active project or a Windows endpoint.

`planFocusaReadChecks({binary,scope,limit})` takes an explicit absolute trusted executable and protected typed project/workstream scope. It produces only `project verify --cwd ROOT --project-root ROOT --json` and `predict recent --project-root ROOT --continuity-id CONTINUITY --limit N --json`. No ambient selected project, alias, default continuity, create/select/repair or forecast mutation command is included. The real operator transport still owns executable provenance, timeouts, protected local access and current receipt capture.

`verifyFocusaReadBinding({...})` accepts those **trusted server-side** invocation receipts, the actual current verification response, existing marker metadata and canonical recent result. It requires matching project root/name/typed ID/fingerprint, at least two independent matching signals, canonical/non-degraded verified identity, `BOUND` scoped decision, no mismatch/ambiguity/rejection, exact existing marker continuity and fresh verification time. The marker's `project_id` is not the prefixed typed `scope_id`. It rejects discovery-only `VERIFY`, stale proof, mismatched continuity, hinted/ambient invocation, advisory results and malformed recent results. An empty canonical workstream stays empty; no forecast/date/probability is fabricated.

The result separates:

- `serverBinding`: protected raw typed root/workstream binding. Never expose it to a browser or let a browser submit it as authority.
- `evidence`: bounded verification status/time/counts, not credential material.
- `publicSummary`: source name, checked state/time, prediction count and writes-disabled qualification; no raw roots, continuity, forecast contents or project selector.

This function validates supplied evidence; it cannot prove that an untrusted caller really ran a command. Do not accept its inputs from browser JSON. It does not persist a project binding or make authority decisions on behalf of Focusa. Existing main-operator verification/configuration boundaries remain intact. Prediction writes still require the exact supported immutable schema, admitted authority and returned receipt; this helper never enables them.

`planUiAiReadChecks(endpoint)` accepts only an explicit assigned cloud `http://127.0.0.1:PORT` or IPv6-loopback endpoint without credentials, queries, fragments or extra paths. It returns GET `/health` and `/api/health/browser` checks with `networkExecuted:false`, `health:not-checked`, `browserRendering:not-tested`. It does not guess the endpoint from an older Windows guide, wake a device, open a browser or declare a page rendered. The caller must use the actual cloud engine and verified current response contract, then perform actual authorized page rendering separately. Endpoint planning is not connectivity or visual acceptance.

## Verification

```
node --test packages/agent-setup/governance-read-proof.test.mjs packages/agent-setup/core-service.compatibility.test.mjs
```

November 26, 2026: **five tests pass** (four pure planning/evidence-boundary cases plus one actual isolated loopback compatibility group). No real Focusa write, project selection, provider/model call, credentials, production service or schedule is involved in these tests. The separate protected existing-installation proof and exact successful read commands are documented in `docs/portable-prediction-history.md`, not baked into this executable module.

The compatibility group reuses the current generic core unchanged. It proves board `GET ?requestId=ORIGINAL` returns actor-scoped reconciliation: `appliedRevision` can remain 1 while the current snapshot is revision 2. That is proof of the original save, not a new edited draft. Missing receipts are null; foreign actors are denied before source reads. It also saves and reads back optional `appearance` and `updates`, and rejects unsupported refresh values. This is local core compatibility, not Focusa integration, public deployment or completed business work.
