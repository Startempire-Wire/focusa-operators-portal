# Workforce source recovery — read-only client reference audit

**Status:** recovery handoff / proposal, not recovered source or live deployment.
**Parent owner:** Focusa Operators Portal; preserve [IMPORT-PROVENANCE.md](../IMPORT-PROVENANCE.md), the locked parent repository and client privacy.
**Related architecture:** [SOVOS PR #54](https://github.com/Startempire-Wire/agent-driven-life-business-os/pull/54). The portal remains a standalone client-owned surface; it is not a new Wirebot runtime, workforce authority or source of task truth.

## Why this audit is necessary

The December 1 import was a clean `git archive HEAD` of 99 tracked files. It explicitly excluded runtime state and untracked Focusa files. Therefore the imported source is not proof of feature parity with the actual deployed portal. The operator recalls a richer workforce UI; the exact implementation, location and reusable dependencies must be established from evidence, not inferred from screenshots.

The locked parent is the development source of truth. The downstream installation is a read-only comparison source, never an upstream development branch. Do not pull the downstream repository into the parent, overwrite its deployment or copy an entire customer environment.

## Build-agent handoff prompt

> Recover the complete, reusable implementation of the Focusa Operators Portal workforce experience. Use the existing approved SSH access to the downstream reference installation ONLY within the current client-consented, read-only scope. If access or permission is missing, record the precise gap and continue with the authorized parent-source audit. Compare the parent repository and its OVH checkout against the authorized reference source, live build and actual backing interfaces. Do not modify, restart, deploy, install on, or push to the downstream system.
>
> Start with IMPORT-PROVENANCE.md and the current parent branch. Inventory the observed live routes, build fingerprints, tracked/untracked/ignored source file metadata, relevant dependency and lock files, generated bundles, runtime entry points, service/adapter ownership and actual authenticated request/response contracts where permitted. Scope inspection to the portal and explicitly relevant worker/task components. Never export a credential, private client record, session, transcript, memory, raw environment file, OAuth grant, production database, or secret-bearing config/log. Do not use git archive as proof of completeness. Report source revision, file hashes or equivalent provenance, and the unchecked complement. Treat missing access as unknown, not missing code.
>
> Trace the actual workforce journey end to end: roster ("Your Bots"), adding or recruiting workers, role/profile templates, worker workspace creation and binding, shared rooms with dynamic participants, agent start/stop/resume and cancellation, assignment packets, primary/fallback execution, running status, task/progress/result views, delegation, authorization, failure/recovery and resource limits. These are features to verify, not assertions that every feature was deployed. Follow frontend routes through backend handlers and native runtime/Focusa/Beads/Flow Mesh interfaces. Separate reusable implementation from client-specific configuration and data. Locate code versus build-only assets versus missing dependencies; do not reconstruct unsupported behavior from labels.
>
> Recover only explicitly approved portable source and necessary sanitized dependencies into a branch of the locked parent. If a feature exists only in a downstream customization, document the ownership/licensing and transfer authorization before copying; otherwise propose a clean parent-side implementation from the verified interface. Preserve attribution and dependencies. Replace client names, paths and identifiers in portable defaults with neutral, scoped configuration; never publish protected information. Do not transplant customer data, credential stores, or runtime state. Keep the source of truth and updates in the parent, and avoid an additional agent/roster/task database, runtime, or memory authority.
>
> Link every recovered or missing capability to exact source files, producer, consumer, disposition and acceptance proof. Use a disposable sanitized fixture to verify the worker + task journey: select an authorized business/project, create or reuse a worker, bind exact assignment and native task, launch once, show running status and live progress in the same work view, recover a dropped update, cancel or resume through the owning runtime, and verify native task/result readback. Test duplicate submissions, denied or revoked access, worker reuse, wrong-scope rejection and absent backend states. Do not claim real activation from a static render or mock.
>
> Open a parent-repository PR with the minimal recovered reusable code or bounded follow-up patches, provenance matrix, dependency reconciliation, tests, and precise unresolved gaps. Document how the same portable contract can be consumed by Wirebot Go and Wirebot App without copying this standalone portal or its private client configuration. Keep SOVOS #54 aligned. Do not use this documentation request as an authorization to deploy, change credentials, or activate an agent.

## Required audit output

| Evidence | Required disposition |
| --- | --- |
| Parent revision and authorized reference revision/build | Exact provenance and observed timestamp |
| Feature-to-route-to-source-to-backend mapping | Present, reusable, client-specific, missing, build-only or unknown |
| Recovered files and dependencies | Authorized scope, hash/revision, portability, license/attribution |
| Worker, assignment, workstream and task references | Canonical owners and joins; no fabricated IDs or duplicate authority |
| Verification | Source review, fixture execution and live observation distinguished |
| Missing components | Exact owner, blocker, suggested minimal patch, evidence required |
| Publication and deployment | No client data/secret transfer; no downstream or production mutation |

**Completion:** recovery is not complete until the parent has reviewed portable source and evidence for the required behavior. This PR carries the prompt only; it does not establish that the reference environment has been accessed or that any source has been recovered.
