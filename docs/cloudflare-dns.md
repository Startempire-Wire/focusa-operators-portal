# Cloudflare DNS Management

## Purpose

SimplyLucy uses Cloudflare command-line tooling on `simplylucy-vps` so Lucy can inspect and manage DNS from the private Tailscale administration node.

## Installed on VPS

Installed globally with npm on `simplylucy-vps`:

- `wrangler 4.127.1` at `/usr/local/bin/wrangler` (`4.128.0` upgrade pending)
- `cloudflare-cli 6.2.0` exposing `cfcli` at `/usr/local/bin/cfcli`

Wrangler OAuth login is complete for `agiltax@gmail.com` on the VPS. The credential file is local to the VPS user at `~/.config/.wrangler/config/default.toml` and must not be copied into Git or chat.

Verification command:

```bash
command -v wrangler cfcli
wrangler --version
wrangler whoami
npm list -g --depth=0 wrangler cloudflare-cli
```

## Agent setup

Official setup instructions were fetched from `https://developers.cloudflare.com/agent-setup/prompt.md`.

Cloudflare Skills were installed for Pi on both the Windows control workstation and `simplylucy-vps`:

```text
~/.agents/skills/<cloudflare-skill>/SKILL.md
~/.pi/agent/skills/<cloudflare-skill> -> ~/.agents/skills/<cloudflare-skill>
```

Installed skill set includes `cloudflare`, `wrangler`, `workers-best-practices`, `durable-objects`, `cloudflare-one`, `cloudflare-email-service`, and related Cloudflare platform skills. Restart Pi sessions to load newly installed skills.

The Cloudflare prompt also recommends MCP servers for MCP-capable agents. Pi documentation states Pi has no MCP, so no MCP servers were registered for Pi. If an MCP-capable agent is added later, configure the Cloudflare MCP endpoints from the official prompt for that agent.

## Security rules

- Never commit Cloudflare API tokens, global API keys, account IDs tied to secrets, zone secrets, Wrangler auth files, or `cfcli` config files.
- Prefer a scoped Cloudflare API token over the legacy global API key.
- Grant the minimum needed permissions, usually limited to selected zones and DNS edit/read permissions.
- Inject tokens at runtime from Bitwarden/`rbw` once Linux Bitwarden setup is complete, or enter them interactively for a single shell session.
- Keep any local Cloudflare config under the VPS user's home directory only, not in the repository.

Suggested token scope for DNS management:

```text
Zone:DNS:Read
Zone:DNS:Edit
Include: only the required zone(s)
```

## Usage examples

Read-only checks with `cfcli`:

```bash
cfcli --token "$CLOUDFLARE_API_TOKEN" zones
cfcli --token "$CLOUDFLARE_API_TOKEN" --domain example.com ls
```

Wrangler authentication/status checks:

```bash
wrangler --version
wrangler whoami
```

Use Wrangler for Cloudflare Workers/pages workflows and Cloudflare CLI (`cfcli`) for direct DNS record listing/editing when appropriate.

## Current DNS routing

The three Cloudflare zones are:

- `agiltax.com`
- `simplylucy.app`
- `simplylucy.vip`

Current public web routing is documented in `docs/vps-web-surfaces.md`; `agiltax.com` public-site routing must be preserved until an approved redesign/migration.

The approved assistant-preview DNS target is:

```text
assistant.simplylucy.app  A  40.160.136.53  proxied
```

Protect this hostname with Cloudflare Access before treating it as ready. The first preview should be static/manual Action Inbox content only; do not expose OpenMessage, MCP, Focusa, Gog, or shell services through Cloudflare DNS.

Approved initial Cloudflare Access email allowlist for the private preview:

- `verious.smith@philoveracity.com`
- `agiltax@gmail.com`

Origin status as of 2026-09-04: nginx on the VPS serves the static SvelteKit Action Inbox build for local `Host: assistant.simplylucy.app` requests. Public DNS for `assistant.simplylucy.app` is still not resolvable and Cloudflare Access is not yet verified.

Earlier DNS changes were made through an authenticated Cloudflare Dashboard browser session because the Wrangler OAuth token is not accepted by the public DNS records API for record writes.

On 2026-09-02, Cloudflare and Google public DNS-over-HTTPS resolvers returned proxied A records for the verified apex/`www` names, and HTTPS returned status 200 through Cloudflare for each verified hostname.

## Remaining work

1. Upgrade Wrangler to `4.128.0` and reverify OAuth identity.
2. Create a least-privilege Cloudflare API token for future direct DNS automation.
3. Store the token in Bitwarden.
4. After `rbw` is registered on the VPS, inject `CLOUDFLARE_API_TOKEN` at runtime.
5. Continue periodic DNS and HTTPS health checks for all six hostnames.
6. Create proxied DNS for `assistant.simplylucy.app`, configure Cloudflare Access with the approved email allowlist, and verify the Access challenge appears before static content.
7. Document approved DNS change/review procedure before future production record changes.
