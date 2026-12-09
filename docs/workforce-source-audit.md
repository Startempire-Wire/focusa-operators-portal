# Workforce source audit — parent reference (read-only)

**Date:** December 8, 2026.
**Scope:** parent repository only. No downstream system was accessed, changed, or restarted in this run.
**Parent revision:** `38f01f7` (December 2, 2026). Import base: Lucy `50940df` via tracked-files-only `git archive` (99 files).
**Companion:** PR #1 (`docs/workforce-source-recovery-handoff.md`) carries the recovery prompt. This file carries the parent-side audit evidence.

## Result

The parent has **no workforce runtime source**. Work display exists as mock-backed UI only. Roster, recruitment, rooms, start/stop/resume/cancel, live task binding, and delegation controls are absent from the parent tree. The reference complement (what the deployed portal actually runs) is **unknown**, not missing — no authorized reference read was performed here.

## Feature-to-source mapping

| Workforce feature | Parent route/UI | Parent source file | Live backend binding | Disposition |
|---|---|---|---|---|
| Worker roster ("Your Bots") | none | none | none | missing |
| Add/recruit workers | none | none | none | missing |
| Role/profile templates | none | none | none | missing |
| Worker workspace creation/binding | none | none | none | missing |
| Shared rooms, dynamic participants | none | none | none | missing |
| Agent start/stop/resume/cancel | none | none | none | missing |
| Assignment packets | Today view | `app/src/lib/planner/components/AssignmentPacket.svelte`, `app/src/lib/planner/components/TodayBriefing.svelte` | none (mock-backed) | display-only, mock-backed |
| Running status | Work view | `app/src/lib/work/components/WorkSessionCard.svelte`, `app/src/lib/work/mockWork.ts` | none (card states "Reference labels only. No evidence files are opened or fetched.") | display-only, mock-backed |
| Task/progress/result views | Work view | same as above | none | display-only, mock-backed |
| Approval actions | Actions view | `app/src/lib/actions/ActionCard.svelte`, `mockActions.ts`, `demoProposal.ts` | none (mock-backed) | display-only, mock-backed |
| Voice talk loop | Talk view | `app/src/lib/voice/components/LiveChat.svelte` (calls `/api/chat/*`) | no `+server` route in this repo | unknown (backend outside parent) |
| Delegation, authorization, failure/recovery, resource limits | none | none | none | missing |
| Imported task list | none (data file) | `.beads/issues.jsonl` (`simplylucy-*` items) | reference export, not a runtime authority | reference-only, not a task backend |

## Native checks (this run, parent `app/`)

Pure-node suites, no install needed. All pass:

- `src/lib/strategy/documentView.test.mjs` — pass, 0 fail.
- `src/lib/actions/demoProposal.test.mjs` — 4 pass, 0 fail.
- `src/lib/planner/today.test.mjs` — pass.
- `scripts/test-appearance.mjs` — pass, 0 fail.

No `vite build` was run (dependencies not installed here). No static-render or deployment claim is made.

## Lane boundaries (checked December 8, 2026)

- Go PR #20 "Go-first persistent work and workforce GUI" — OPEN proposal. Not duplicated here.
- App PR #44 "Contextual portfolio, worker and live task GUI" — OPEN proposal. Not duplicated here.
- This portal stays a standalone client surface. It will consume shared contracts, never a cloned runtime, worker/task database, or private client config.

## Gaps needing owner decision or authorized access

1. **Reference read not done.** Comparing the parent against the deployed build needs the approved read-only reference route used within its current consent scope. Without it, build-only vs missing cannot be separated.
2. **No portable workforce source recovered.** Nothing was copied anywhere. Any future recovery must be explicitly approved portable source with neutral defaults, never customer data, credentials, or runtime state.
3. **Talk backend unknown.** `/api/chat/*` has no parent-side handler. Ownership of that backend is unresolved.

## Next step

Owner decides whether to grant the read-only reference read (then the PR #1 handoff prompt executes) or to scope a clean parent-side workforce build from verified contracts with Go/App lanes. This audit is evidence either way. It changes no runtime, store, schedule, credential, or customer record.
