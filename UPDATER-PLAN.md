# Portal updater plan — portable upgrades

Goal: clients on an old portable portal can move to a newer version safely, without losing their white-label name, guide, or settings.

## Version source of truth
- `app/package.json` version + git tag `portal-vX.Y.Z` on Startempire-Wire/focusa-operators-portal main.
- `version.json` in the built output (name, version, built-at). Her server used this pattern for releases.

## Update check (client side, no secrets)
- Portal checks `https://portal.focusa.dev/version.json` on load, once per day.
- Shows "Update available" only. Never auto-replaces white-label fields.
- Manual "Update" button in Settings.

## Safe apply
1. Download new static bundle to a new release folder: `/srv/focusa-portal/releases/portal-<sha>/`
2. Copy forward only: portal name, guide content, theme, Talk assistant name from current `config/portal.json`.
3. Keep last good release symlinked as `previous`. Flip `current` symlink only after health check passes.
4. Health check: manifest loads, routes return 200, version matches tag.
5. Rollback = flip `current` back to `previous`. One command.

## What never migrates automatically
- Secrets, tokens, Access lists, customer data, logs, state.
- Those stay on the client box, ignored by git.

## Next build steps
1. Add `version.json` emit to `app` build.
2. Add `config/portal.json` (portalName, assistantName, theme, guide ref) with safe defaults = Focusa Operators Portal.
3. Add `scripts/portal-update.sh` implementing download + copy-forward + flip + rollback.
4. Prove on portal.focusa.dev with two back-to-back versions before offering to clients.
