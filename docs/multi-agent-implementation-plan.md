# Multi-Agent Implementation Plan

## Purpose

Coordinate parallel implementation of the SimplyLucy SvelteKit PWA + OpenClaw path without agents overwriting each other.

This document is the active handoff map for the first implementation sprint.

## Current baseline

Baseline commit for this sprint:

```text
e2169d0 Plan SimplyLucy Svelte PWA assistant path
```

All implementation branches/worktrees below were created from this baseline.

## Active implementation worktrees

| Agent lane | Bead | Branch | Worktree | Primary ownership |
| --- | --- | --- | --- | --- |
| PWA shell | `simplylucy-fcz` | `agent/fcz-svelte-shell` | `C:/Users/preem/SimplyLucy-worktrees/fcz-svelte-shell` | Create SvelteKit app scaffold, route skeletons, build/test scripts, PWA shell files |
| Domain models | `simplylucy-gyr` | `agent/gyr-domain-models` | `C:/Users/preem/SimplyLucy-worktrees/gyr-domain-models` | TypeScript domain models and synthetic mock stores; wait for or rebase onto shell scaffold before touching app structure |
| Cloudflare Access | `simplylucy-gv3` | `agent/gv3-cloudflare-access` | `C:/Users/preem/SimplyLucy-worktrees/gv3-cloudflare-access` | Cloudflare Access policy setup, DNS/auth verification notes, deployment runbook updates; no PWA source edits unless coordinated |

Existing separate audit worktrees observed:

| Branch | Worktree | Rule |
| --- | --- | --- |
| `audit/expanded-1000` | `C:/Users/preem/SimplyLucy-worktrees/audit-expanded-1000` | Do not edit unless you own the audit task. |
| `audit/social-media` | `C:/Users/preem/SimplyLucy-worktrees/audit-social-media` | Do not edit unless you own `simplylucy-zh9`. |

## Queued Chief-of-Staff lanes

These lanes should start only after their dependencies are ready and the lead assigns fresh worktrees from current `main`:

| Lane | Bead | Planned ownership | Shared-file coordination |
| --- | --- | --- | --- |
| Strategy/knowledge viewer | `simplylucy-1qv` | `/strategy`, `app/src/lib/strategy/**`, build-time allowlisted knowledge catalog | Coordinate `app/package.json`, global navigation, and `/today` integration with the lead |
| Daily planner/orchestration | `simplylucy-q7m` | Chief-of-Staff briefing, priorities, WIP, worker assignment, and portfolio outcome models/UI | Rebase after active `/today`, `/work`, `/actions`, and domain-model lanes are integrated |

The canonical source for both is `docs/chief-of-staff-operating-strategy.md`; implementation constraints for the viewer are in `docs/strategy-markdown-viewer.md`.

## No-overlap rules

1. Every agent must work from its assigned worktree.
2. Every agent must claim or already have an assigned Beads issue before writing.
3. Do not edit `.beads/issues.jsonl` from implementation branches except to update the task you own.
4. Do not edit shared roadmap/spec docs from implementation branches unless the task explicitly requires docs.
5. Do not touch another lane's owned files without lead coordination.
6. Do not close Beads until completed and verified.
7. Commit changes on the lane branch; the lead integrates branches back to `main`.

## Lane details

### Lane A — SvelteKit PWA shell (`simplylucy-fcz`)

Owned files/directories:

```text
app/package.json
app/package-lock.json or app/pnpm-lock.yaml
app/svelte.config.*
app/vite.config.*
app/tsconfig.json
app/src/routes/**
app/src/lib/shell/**
app/static/manifest.webmanifest
app/static/**
```

Acceptance:

- SvelteKit app exists under `app/`.
- Routes exist: `/today`, `/talk`, `/actions`, `/work`, `/activity`, `/settings`.
- PWA manifest exists.
- `npm install`/chosen package manager succeeds.
- Build or static check succeeds.
- No live backend, no secrets.

### Lane B — Domain models/mock stores (`simplylucy-gyr`)

Owned files/directories after shell scaffold exists:

```text
app/src/lib/domain/**
app/src/lib/actions/**
app/src/lib/audit/**
app/src/lib/work/**
app/src/lib/voice/**
app/src/lib/customer/**
```

Acceptance:

- TypeScript types exist for User, ActionItem, Approval, AuditEvent, WorkSession, VoiceTranscript, CustomerRequest, ProviderCall.
- Mock data is synthetic/sanitized.
- Models support future Cloudflare Access identity now and better-auth/app-native identity later.
- No real messages, credentials, source IDs, or private evidence.

Coordination note: if the shell branch has not landed, this lane should prepare a small patch or wait/rebase rather than creating conflicting app scaffold files.

### Lane C — Cloudflare Access (`simplylucy-gv3`)

Owned areas:

```text
docs/public-assistant-ui-deployment.md
docs/assistant-auth-architecture.md
docs/cloudflare-dns.md
docs/vps-web-surfaces.md
scripts/local/*cloudflare*access*   # ignored/local only if needed
Cloudflare Dashboard / Access configuration
```

Acceptance:

- Cloudflare Access application exists for `assistant.simplylucy.app`.
- Policy allows only approved identities.
- DNS target is `assistant.simplylucy.app A 40.160.136.53 proxied` if/when deployment proceeds.
- Public unauthenticated request reaches Access challenge before static page.
- No Cloudflare tokens or credentials in Git/chat/logs.

## Integration order

1. Merge Lane A shell first.
2. Rebase/merge Lane B domain models onto Lane A.
3. Merge Lane C docs/config once Access is verified or clearly marked blocked.
4. Then unlock UI implementation tasks:
   - `simplylucy-4mp` Action Inbox and audit UI.
   - `simplylucy-ssm` Talk/transcript UI.
   - `simplylucy-7f6` Work dashboard.
5. Integrate active UI lanes and refresh `main`.
6. Start `simplylucy-1qv` in a dedicated worktree for `/strategy`; do not edit active lane files.
7. Start `simplylucy-q7m` after Today/Work/Actions contracts are stable.
8. Deploy preview only after shell + Action Inbox + Cloudflare Access are ready.

## Commands

Create/update status from each lane:

```bash
br show <issue-id>
br update <issue-id> --notes "..."
br sync --flush-only
git status
git diff --check
git commit -m "..."
```

Lead integration:

```bash
git fetch --all
git worktree list
git checkout main
git merge --no-ff agent/fcz-svelte-shell
git merge --no-ff agent/gyr-domain-models
git merge --no-ff agent/gv3-cloudflare-access
br sync --flush-only
git push
```

## Verification discipline

Each lane must report:

- what changed;
- what was verified;
- what remains blocked;
- whether any credentials/auth were touched;
- whether docs/Beads were updated.

No lane may declare public readiness without UIAI/browser verification or equivalent documented verification.
