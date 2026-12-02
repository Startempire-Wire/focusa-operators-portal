# Public Assistant UI Deployment Plan

## Purpose

Deploy a first public, authenticated SimplyLucy UI for communicating with Lucy's assistant workflow without exposing live messaging, OpenMessage, MCP, Google credentials, Focusa state, or agent control surfaces.

This is intended to prevent parallel agents from being surprised by the chosen fast path.

## Current decision

The Engineer approved building a public subdomain UI with authentication required.

Initial target:

```text
https://assistant.simplylucy.app/
```

Initial product slice:

```text
SimplyLucy Action Inbox prototype
```

The prototype should be static/manual-data only until a separate task explicitly authorizes live integrations.

## Non-goals for this slice

Do **not** include any of the following in the first public deployment:

- Real SMS/RCS, WhatsApp, Signal, or Google Messages pairing.
- OpenMessage exposed on the public internet.
- MCP endpoints exposed on the public internet.
- Live Google Workspace mutation actions.
- Agent shell/control surfaces.
- Focusa entitlement material or protected evidence artifacts.
- Secrets, cookies, QR pairing state, OAuth tokens, message databases, or logs containing real message content.

## Intended architecture for this slice

```text
Cloudflare DNS
  assistant.simplylucy.app -> simplylucy-vps public IPv4, proxied

nginx on simplylucy-vps
  HTTPS virtual host for assistant.simplylucy.app
  server-side authentication gate
  static files from /srv/simplylucy/assistant/public

Action Inbox prototype
  static/manual content only
  no live backend
  no message send capability
```

## Authentication posture

The preferred MVP gate is **Cloudflare Access / Cloudflare One** for `assistant.simplylucy.app`, restricted to approved email identities with OTP or an approved identity provider. See `docs/assistant-auth-architecture.md`.

Approved initial Cloudflare Access email allowlist:

- `verious.smith@philoveracity.com`
- `agiltax@gmail.com`

Nginx Basic Auth is allowed only as a temporary fallback or secondary guard while Cloudflare Access is being configured. It is not the preferred final MVP auth layer.

Rules:

- Prefer Cloudflare Access for the public preview.
- Do not paste generated Basic Auth credentials into chat if fallback credentials are generated.
- Do not commit generated credentials.
- Store fallback auth files under `/srv/simplylucy/assistant/config/` with restricted permissions.
- Move fallback credentials to Bitwarden when the vault/session path is available.
- Introduce better-auth or another app-native auth layer later only when the assistant has a real backend, roles, sessions, approvals, and mutation APIs.

## VPS file layout

Use the existing reserved assistant partition:

```text
/srv/simplylucy/assistant/
  public/   # public static UI assets
  config/   # auth/config, local only, never committed
  state/    # runtime state, local only, never committed
  logs/     # runtime logs, local only, never committed
```

## DNS plan

Preferred hostname:

```text
assistant.simplylucy.app
```

Cloudflare record:

```text
assistant.simplylucy.app  A  40.160.136.53  proxied
```

If Cloudflare API automation is unavailable, use the authenticated Dashboard browser session. Wrangler OAuth can enumerate zones but should not be assumed to have DNS Records API write permission.

## Nginx plan

Origin status as of 2026-09-04: the current static SvelteKit Action Inbox build is deployed to `/srv/simplylucy/assistant/public`, and the dedicated nginx site below is installed and serving `/actions` correctly for a local `Host: assistant.simplylucy.app` request. Public DNS and Cloudflare Access are still pending.

Create a dedicated nginx site, separate from landing pages:

```text
/etc/nginx/sites-available/simplylucy-assistant
/etc/nginx/sites-enabled/simplylucy-assistant
```

Requirements:

- Match only `assistant.simplylucy.app`.
- Redirect HTTP to HTTPS.
- Use the existing origin TLS approach unless replaced by a reviewed TLS change.
- Require Cloudflare Access before serving content; temporary nginx Basic Auth may remain as defense-in-depth/fallback during setup.
- Add `X-Robots-Tag: noindex, nofollow, noarchive`.
- Do not proxy localhost services for this slice.

## Verification checklist

Before telling the Engineer it is ready:

1. `nginx -t` succeeds.
2. `systemctl reload nginx` succeeds.
3. If nginx Basic Auth fallback is enabled, local host-header check returns `401 Unauthorized` without credentials and `200 OK` with fallback credentials.
4. Cloudflare DNS record exists and is proxied.
5. Cloudflare Access application/policy exists for `assistant.simplylucy.app` and allows only approved identities: `verious.smith@philoveracity.com` and `agiltax@gmail.com`.
6. Public HTTPS URL without Access login reaches the Cloudflare Access challenge, not the static page.
7. Public HTTPS URL after approved Access login returns the Action Inbox page.
8. Page contains no real message content, secrets, unsupported claims, or live send controls.
9. Docs and Beads notes are updated.

## Rollback

If anything goes wrong:

1. Disable nginx assistant site:

```bash
sudo rm -f /etc/nginx/sites-enabled/simplylucy-assistant
sudo nginx -t
sudo systemctl reload nginx
```

2. Disable the Cloudflare Access application/policy or remove the allowed identity.
3. Remove or disable Cloudflare `assistant.simplylucy.app` record.
4. Preserve `/srv/simplylucy/assistant/config/` only if credentials need to be retained; otherwise rotate/delete them.

## Parallel-agent coordination

Active/related Beads:

- `simplylucy-847` — Deploy public authenticated Action Inbox prototype.
- `simplylucy-zg1` — Specify SimplyLucy Action Inbox MVP.
- `simplylucy-y93` — Prototype Action Inbox with manual seed data.
- `simplylucy-r6t` — Evaluate OpenMessage demo-mode messaging connector.
- `simplylucy-zae` — Specify OpenClaw + Focusa-backed SimplyLucy Assistant web surface.

Do not close these actions until their scoped work is actually complete and verified.

Agents working on OpenClaw, Focusa, Gog, OpenMessage, or VPS services should treat this deployment as a **static authenticated UI slice**, not as approval to expose live assistant/messaging capabilities.
