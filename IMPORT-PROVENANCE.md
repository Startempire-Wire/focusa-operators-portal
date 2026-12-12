# Import provenance — LOCKED: this repo is the parent source of truth

**December 12, 2026 — [corrected portable source and comparison](docs/default-portal-baseline.md)**. One authorized recovery, not ongoing synchronization. The parent remains authoritative. Earlier import notes below are historical.

- **Parent source of truth (locked Dec 1 2026, owner order):** `/data/wirebot/repos/focusa-operators-portal` on our OVH server. All portal development happens here. All `portal-v*` tags are cut here. No upstream pulls after this point.
- **Lucy box status:** downstream client, read-only for reference only (live build bytes for comparison, never for development, never written to).
-
- Original import (historical):
- Source: SimplyLucy VPS `/home/ubuntu/SimplyLucy` (repo `agiltax-cloud/SimplyLucy`, HEAD `50940df`), copied Dec 1 2026 with owner approval over the on-demand Wirebot SSH route.
- Scope: clean `git archive HEAD` snapshot (tracked files only, 99 files). Runtime state, node_modules, backups, and untracked Focusa files excluded.
- Contents: SimplyLucy Assistant PWA (`app`, name `simplylucy-pwa`, SvelteKit + adapter-static, manifest `SimplyLucy Assistant`, routes: actions, activity, settings, talk, today, work) plus docs, scripts, patches.
- New upstream: `Startempire-Wire/focusa-operators-portal` (private). Old `agiltax-cloud` origin not carried. No push was made to Lucy's repo.
- Next: rename/generalize for our customer base when ready. No build started yet.
- Update Dec 1 2026: renamed to official Focusa Operators Portal. Purpose locked as portable white-label client portal. Planned home portal.focusa.dev (free). Updater plan added. No build started yet.
