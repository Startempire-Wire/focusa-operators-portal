# Lucy upgrade path — backwards-compatible portable

Owner + Chief-of-Staff rule: future Lucy upgrades never break her setup or ours.
Her box is read-only to us. All changes happen on our side.

## Tracks
- **Source track** (`app/` in this repo): SvelteKit source, byte-identical to Lucy base
  `1f9c67e`, except the sanctioned `app/static/brand.json`. No logic edits, ever.
- **Mirror track** (`/data/wirebot/deploy/.../current`): served static build, byte-identical
  core subset of her live release (see deploy `version.json` for release id + checksums).

## Upgrade steps (new Lucy base drop)
1. **Fetch read-only** (separate manual step, never in automation): `git archive` of the
   pinned base, or `rsync` of `/srv/simplylucy/assistant/current`. Strict host
   verification. Never touch `/home/ubuntu/*`, never chmod/sudo/push/restart her side.
2. **Refuse docs/secrets**: drop must be app/core only. No docs, secrets, state, backups,
   logs. Secret-value scan must be empty (prose mentions don't count; values do).
3. **Run** `scripts/lucy-base-upgrade.sh <drop> <release-id> <base-commit>`: stages
   `app/`, preserves `static/brand.json`, proves `diff -rq` empty except brand files,
   restores brand defaults from `config/portal.json` if missing, requires `version`
   fields, keeps previous deploy for rollback.
4. **Rebuild / re-mirror** deploy `current`; regenerate deploy `version.json`
   (release id, file count, aggregate sha256).
5. **Verify**: local `/today` + `/strategy` return 200; tunnel `portal.focusa.dev`
   returns 302 Access gate. Roll back to `previous-rollback` on any failure.
6. **Commit + tag** (`portal-vX.Y.Z-...`, Startempire-Wire only). Never push to her repo.

## Rollback
`deploy/previous-rollback` (or named `previous-*`) holds the last good build.
Flip `current` back in one copy. No rebuild needed.
