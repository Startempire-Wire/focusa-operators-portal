# Workbench → client upgrade flow

Direction (owner order 2026-12-01): **our portal is the master workbench**.
Lucy is a downstream client like any other. We build upgrades here; she receives
versioned packs. Nothing is pulled from her to develop; nothing is pushed to her
without her explicit pull.

## Roles
- **Workbench** (this repo + `/data/wirebot/deploy/focusa-operators-portal/`):
  the only place portal code changes. Base: Lucy `1f9c67e`, byte-identical start.
- **Client** (Lucy, and future clients): applies our packs on her own box, on her
  schedule, with her own verify + rollback. Her setup is never touched by us.

## Backwards-compat contract (every workbench change must obey)
1. **Additive only**: new routes, new files, new brand keys. Never rename or remove
   an existing route, file, or brand key a client may rely on.
2. **Config-driven brand**: all differences live in `config/portal.json` (repo root)
   and the sanctioned `app/static/brand.json` exception. New keys ship with defaults;
   missing keys fall back to defaults via the updater — never a hard failure.
3. **No hard client paths**: no `/srv/...`, hostnames, IPs, or client names in code.
   Content strings that name a client are data, fixed per-client at pack-apply time
   from that client's own brand config — never by editing shared code.
4. **Versioned everything**: brand configs carry a `version` field; every pack carries
   `version.json` + `SHA256SUMS` + `MIGRATION.md`. A client can verify before applying.
5. **Copy-forward + rollback**: applying a pack copies the client's existing brand
   config forward, verifies route health, and keeps the previous build one flip away.

## Pack flow
1. Workbench: build change additively → stage → prove `diff -rq` vs base shows only
   intended additions → run `scripts/build-upgrade-pack.sh` → pack appears under
   `packs/<version>/` with static files + `version.json` + `SHA256SUMS` + `MIGRATION.md`.
2. Client (on her box, her call): fetch pack → verify checksums → copy forward her
   brand config → swap into place → health-check (`/today`, `/strategy` 200,
   manifest + version match) → keep previous for rollback.
3. Any health failure → flip back to previous. Report the pack version + failing check.
   Workbench fixes forward in the next pack; never hot-edits a client box.

## What never flows downstream
Secrets, tokens, Access lists, customer data, logs, state, and Lucy-private docs.
Packs contain code + generic assets + migration notes only.
