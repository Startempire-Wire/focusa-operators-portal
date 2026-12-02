# VPS Web Surfaces

## Purpose

`simplylucy-vps` is partitioned for lightweight public web surfaces without mixing static landing pages, future assistant services, credentials, runtime state, or repository files.

## Current partitions

| Path | Purpose | Ownership | Public posture |
| --- | --- | --- | --- |
| `/srv/simplylucy/landing-pages` | Static quick landing pages for Lucy-owned domains | root-managed nginx content, per-domain directories | Public Cloudflare-proxied placeholder pages |
| `/srv/simplylucy/assistant` | Reserved SimplyLucy Assistant surface and static Action Inbox preview | `ubuntu:ubuntu`; private config/state/logs and public assets | Static Action Inbox build deployed to origin nginx; public DNS and Cloudflare Access still pending before external readiness |

Assistant partition layout:

```text
/srv/simplylucy/assistant/
  public/   # placeholder/static public assets
  config/   # local-only config, never committed
  state/    # runtime state, never committed
  logs/     # runtime logs, never committed
```

## Nginx status

Nginx is installed and enabled on the VPS. The default landing page is served from:

```text
/srv/simplylucy/landing-pages/_default
```

UFW allows public `80/tcp` and `443/tcp` for the landing pages. Nginx is active, Cloudflare proxying and origin TLS are configured, and public SSH remains blocked. Loopback-only UIAI and Focusa services are not proxied by this configuration.

## Cloudflare/DNS status

Wrangler OAuth is authenticated on the VPS for `agiltax@gmail.com`. Using the Wrangler OAuth token, the three Cloudflare zones were enumerated as:

- `agiltax.com`
- `simplylucy.app`
- `simplylucy.vip`

The Wrangler OAuth token has `zone:read` but does not allow DNS record read/write through the public Cloudflare DNS API. DNS record changes were completed through an authenticated Cloudflare Dashboard browser session using the dashboard's same-origin API; no API token was copied into Git or chat.

Current domain-page work completed on the VPS:

1. Created one per-domain directory under `/srv/simplylucy/landing-pages/<domain>`.
2. Installed one nginx server block per domain.
3. Deployed polished placeholder landing pages with no claims beyond reserved/private-preview status.
4. Installed a local self-signed origin certificate for Cloudflare Full-mode origin TLS.
5. Opened VPS firewall ports 80/tcp and 443/tcp for public web traffic while keeping public SSH blocked.
6. Upserted proxied Cloudflare `A` records for `simplylucy.app`, `simplylucy.vip`, and their `www` hosts to the OVH VPS public IPv4 `40.160.136.53`.
7. Restored `agiltax.com` and `www.agiltax.com` to the existing public website routing after confirming that an existing public site should remain live until a reviewed redesign/migration.

Current DNS records for web routing:

| Name | Type | Content | Proxy |
| --- | --- | --- | --- |
| `agiltax.com` | A | `162.159.140.166` | Proxied; restored existing public website routing |
| `www.agiltax.com` | CNAME | `sites.ludicrous.cloud` | Proxied; restored existing public website routing |
| `simplylucy.app` | A | `40.160.136.53` | Proxied |
| `www.simplylucy.app` | A | `40.160.136.53` | Proxied |
| `simplylucy.vip` | A | `40.160.136.53` | Proxied |
| `www.simplylucy.vip` | A | `40.160.136.53` | Proxied |

DNS/HTTPS verification on 2026-09-02:

- Cloudflare and Google public DNS-over-HTTPS resolvers return proxied A records for all six apex/`www` names.
- HTTPS returns status 200 through Cloudflare for all six names.
- The Windows host's local resolver temporarily retained negative cache entries for three newly created names; public authoritative resolution was healthy.

Remaining DNS/TLS work:

1. Redesign and migrate the existing `agiltax.com` public website only after content inventory, design review, and explicit cutover approval.
2. Create/store a least-privilege Cloudflare DNS API token for future non-browser DNS automation.
3. Replace the self-signed origin cert with a Cloudflare Origin Certificate or ACME certificate if required by the final TLS policy.
4. Continue periodic public DNS and HTTPS monitoring.

## Assistant MVP coordination

The current fast path for the assistant UI is documented in `docs/simplylucy-action-inbox-mvp.md` and `docs/public-assistant-ui-deployment.md`.

The Engineer approved a first public authenticated preview at `assistant.simplylucy.app`, using the existing `/srv/simplylucy/assistant` partition. This is a static/manual Action Inbox slice only, not a live OpenClaw/OpenMessage/Focusa service exposure.

Origin deployment status as of 2026-09-04: the SvelteKit static build is deployed under `/srv/simplylucy/assistant/public`, served by `/etc/nginx/sites-available/simplylucy-assistant`, and verified locally with a Host-header request to `/actions`. External DNS and Cloudflare Access are not yet complete.

Agents should treat the VPS assistant partition as a public-preview deployment target for this static authenticated slice, while local/demo MVP work can continue asynchronously. OpenClaw, Focusa, Gog-on-VPS, rbw setup, and OpenMessage real-account pairing remain separate workstreams.

Do not expose OpenMessage, MCP endpoints, messaging sessions, or live assistant services publicly until the relevant service policy, app authorization boundary, approval rules, and rollback/revocation plan are documented and approved. Static/manual preview content may be public only behind Cloudflare Access.

## Security rules

- Do not store Cloudflare tokens, Wrangler auth files, assistant secrets, OAuth tokens, Focusa entitlement material, API keys, messaging sessions, QR pairing state, message databases, exports, or session state in Git.
- Keep landing pages static and low-risk unless a reviewed content/service change explicitly replaces the placeholders.
- Keep the Assistant static/manual-only until OpenClaw/Focusa auth, service boundaries, resource policy, app authorization, and rollback are documented.
- Do not proxy private loopback services publicly without an explicit spec and Beads task.

## Verification

Current checks performed:

```bash
systemctl is-active nginx
sudo ufw status
curl -I http://127.0.0.1/
find /srv/simplylucy -maxdepth 3 -type d -print
sudo nginx -t
sudo systemctl reload nginx
curl -H 'Host: assistant.simplylucy.app' http://127.0.0.1/actions
```

External verification covered Cloudflare and Google DNS-over-HTTPS plus HTTPS status for every apex and `www` name. Assistant external verification is pending Cloudflare DNS and Access configuration.

## Remaining work

- Create and protect a least-privilege Cloudflare DNS API token for direct non-browser automation.
- Configure and verify Cloudflare Access for `assistant.simplylucy.app` before declaring the static Action Inbox preview ready.
- Complete the live Assistant auth, Focusa entitlement, resource, TLS, public-exposure, verification, and rollback specification before replacing static/manual content with any live service.
