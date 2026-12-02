# Portable modules — Portal / Wirebot App / Wirebot Go

Principle: build once, lift anywhere. Same logic, different skin. No shared runtime.

- `portal-core` (this repo): Today, Work, Actions, Activity, Talk, Settings flows, Action Inbox queue, audit readback, version.json + updater.
- Each module exposes: `logic/` (pure TS, no CSS), `ports/` (Focusa primitives, UIAI browser, storage), `ui/` (Svelte for portal, adapted for App/Go).
- Transfer rule: copy `logic/` + `ports/` verbatim. Rewrite only `ui/` skin for Wirebot App and Wirebot Go.
- No shared software: no cross-imports, no monorepo, no live service calls. Copy + adapt per target.
- Focusa primitives integrated per module: scope identity, workpoint, evidence write on approve/update.
- UIAI browser per module: bounded captures for QA, receipts stored, sessions closed.

Module list (incremental):
1. `today` — morning dashboard
2. `work` — work queue
3. `actions` — Action Inbox approvals
4. `activity` — audit timeline
5. `talk` — voice loop
6. `settings` — white-label name/guide/theme + update button

Versioning: portal tags `portal-vX.Y.Z`. Downstream copies note source tag in their own CHANGELOG. Updater keeps portal clients current; App/Go pull modules on their own release train.
