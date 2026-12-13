# Focusa Operators Portal

**[Default baseline and comparison](docs/default-portal-baseline.md)** · Use the integrated product for new installations.

> **Current product:** [portable application](portal/) · [operations and recovery](ops/) · [inventory, gaps and priorities](docs/operators-portal-product-audit.md).
> Use `portal/` and `ops/` as the single source for new releases. The root-level app and its original instructions below are historical. Never deploy the older root app over the current product. Installation data stays outside Git.

Private IP. Portable, white-label operator portal PWA for clients.

This is the standalone portal Sovereign Wirebot boxes can run without any connection to Sir V3's hosted service version. Part of the Focusa operator setup. Offered now, price rises as updater and white-label releases land.

## What this is
- SvelteKit static PWA, installable, works standalone.
- App name: `simplylucy-pwa`. Manifest: `SimplyLucy Assistant`, start at `/today`, display standalone.
- Routes: today, work, actions, activity, talk, settings.
- Neutral product profile: portal name, guide, and theme are white-label fields. Talk assistant name stays separate.
- Core stays the same across clients. Each client gets name, guide, theme.

This is outside Wirebot. Wirebot stays Chief of Staff. We reuse Action Inbox approvals, Today/Work/Activity flow, audit readback, and Talk voice loop ideas into Wirebot Go. No Wirebot service code moves here.

## Origin
Imported Dec 1 2026 from SimplyLucy VPS `/home/ubuntu/SimplyLucy` (`agiltax-cloud/SimplyLucy` @ `50940df`) with owner approval, clean HEAD snapshot. No push was made to Lucy's repo. Old origin not carried.

Her precedent that proves this shape:
- `assistant.simplylucy.app` — private Lucy/Engineer/operator UI with Cloudflare Access. Today, Strategy, Action Inbox, Talk, Work, Activity, Settings.
- `hello.simplylucy.app` — future public customer surface, rate-limited, no private records.
- White-label split: neutral Focusa Operators Portal profile plus separate Talk assistant name, editable guide, versioned CMS custody.
- Built artifacts on her box used names like Focusa Operators Portal v1 and focusa-portal releases.

Lucy-private mail ops docs (triage, Laya evals, backups) were reviewed and left out. They are not part of this white-label IP.

## Focusa primitives — thorough integration (planned)
Today the portal is a product shell. We integrate Focusa deeply, not as a label:
- Project genesis + trajectory binding + workpoint as the portal's scope identity.
- Authority entitlement for licensed Workpoints, Evidence, Silent Sessions.
- Evidence ledger for every approval, guide change, and portal update.
- Contract proof before any live activation. No placeholder values.

See `docs/focusa.md` for the starting runtime notes. Full doctor + entitlement activation is still required.

## UIAI Engine browser — integration (planned)
The portal proves itself with a real browser, same as her stack:
- UIAI local endpoint with health + browser health, on-demand Chromium.
- Bounded capture wrapper limited to approved hosts, receipt verified, private file perms, session closed.
- Use for portal QA: mobile/desktop captures, visual verification before claiming done, multi-step flows via agent card + diagnostics.
- Windows stays optional and explicit. Cloud unattended route is primary.

See `docs/uiai-engine.md` for the starting runtime notes.

## Updater — clients always get newer versions
See `UPDATER-PLAN.md`. Short version:
- Tags `portal-vX.Y.Z` + build `version.json`. Portal checks daily, shows Update available, manual apply in Settings.
- New release folder, copy forward portal name/guide/theme/assistant name only, keep last good as previous, flip current after health check, one-command rollback.
- Secrets, tokens, Access lists, customer data never migrate.

## Run it
Planned home: `https://portal.focusa.dev/` (free as of Dec 1 2026 check).

Local preview from source:
```bash
cd app
npm ci
npm run dev -- --host 127.0.0.1
npm run build
```
Serve `build/` statically behind Cloudflare Access. Copy forward `config/portal.json` for white-label.

## Structure
- `app/` — SvelteKit PWA source (routes, lib, static manifest).
- `docs/` — product and runtime notes, including Focusa, UIAI, Action Inbox MVP, PWA roadmap, auth, deployment.
- `scripts/` — portal helpers.
- `patches/` — Windows compat patches carried from origin.
- `PURPOSE.md` — offering position.
- `UPDATER-PLAN.md` — upgrade design.
- `IMPORT-PROVENANCE.md` — import receipt.

## Status
Private. IP of Startempire-Wire. Incremental build. No live deploy yet. Next: wire `portal.focusa.dev` DNS, stage first static build with Access on, prove two back-to-back updates, then offer to clients.
