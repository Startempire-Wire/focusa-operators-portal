# Changelog — Focusa Operators Portal

## [Unreleased — workbench direction]
- **Parent source locked (Dec 1 2026, owner order):** `/data/wirebot/repos/focusa-operators-portal` on our OVH server is the single source of truth. Lucy box is a downstream read-only client. No upstream pulls after this; all `portal-v*` tags cut here. See IMPORT-PROVENANCE (locked header) + `docs/WORKBENCH-TO-CLIENT-FLOW.md`.
- Direction reversed per owner: OUR portal is the master workbench; Lucy is a downstream client like others. Upgrades flow workbench → client, never pulled for development, never pushed without her pull.
- New `docs/WORKBENCH-TO-CLIENT-FLOW.md`: additive-only contract, config-driven brand, no hard client paths, versioned packs, copy-forward + rollback.
- New `scripts/build-upgrade-pack.sh`: assembles versioned client packs (static build + version.json + SHA256SUMS + MIGRATION.md), self-verified. Sample pack `portal-v1.3.0` built (422 files). Pack format prepared only; nothing sent to any client.

## [1.2.1-byte-identical] — 2026-12-01
- Owner order: app/ source is byte-identical to Lucy's live base `1f9c67e` (diff -rq empty, sha256 match, 71 files).
- All code-level branding removed. Branding lives ONLY in `config/portal.json`, not in code edits.
- Deployed build is the identical Lucy build (SimplyLucy manifest/theme); portal release tracked in deploy `version.json`.
- Deviation noted: app/package.json is Lucy's (`simplylucy-pwa 0.0.1`) per byte-identical order, not the portal semver contract.

## [1.2.0] — 2026-12-01
- Same base as Lucy's live assistant: SimplyLucy repo `1f9c67e` (62 commits ahead of the old `50940df` base).
- New Knowledge route (`/strategy`): approved operating documents and strategy library.
- New shell: mobile menu, skip link, AppearanceControls with light/dark themes, Today briefing, LiveChat and transcript review in Talk, session cards in Work.
- White-label is now portable config: `app/static/brand.json` (portalName, shortName, mark, tagline, theme) applied through `src/lib/brand.ts`. Page logic identical to Lucy; skin only. Updater copies brand.json forward.
- Missing vs Lucy live release: legacy office bundle pages (briefings, calendar, conversations, guide, help, knowledge, money, search, system, team, user-guide) stay Lucy-private and are out of white-label scope.

## [1.1.0] — 2026-12-01
- White-label branding: Focusa Operators Portal, Focusa Portal short name, Focusa cyan theme.
- Package renamed to focusa-operators-portal. UI strings moved from SimplyLucy to Focusa Portal.
- Portable modules strategy locked for Portal/App/Go.

## [1.0.0] — 2026-12-01
- Baseline import from SimplyLucy Assistant PWA as official Focusa Operators Portal.
- Portable white-label contract: portalName, guide, theme, separate Talk assistant name.
- Routes: today, work, actions, activity, talk, settings.
- Purpose + updater plan + IP standing locked. Private repo.
