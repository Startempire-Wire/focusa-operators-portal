# SimplyLucy VPS Node

## Role

`simplylucy-vps` is the private Linux automation and always-on service node. Administrative access is through Tailscale SSH.

## Installed tooling

- Ubuntu 26.04 LTS
- Tailscale and Tailscale SSH
- Git
- Beads Rust `br 0.5.7`
- Gog CLI `v0.38.1` (`v0.38.2` upgrade pending)
- `rbw 1.15.0`
- Node.js `22.22.1`
- Pi `0.84.4`
- tmux `3.6`
- Wrangler `4.127.1` authenticated with Cloudflare OAuth for `agiltax@gmail.com` (`4.128.0` upgrade pending)
- Cloudflare CLI `cfcli` from `cloudflare-cli 6.2.0`
- Cloudflare Skills installed for Pi under `~/.pi/agent/skills`

## Repository access

The private SimplyLucy repository is cloned at:

```text
/home/ubuntu/SimplyLucy
```

GitHub access uses a repository-scoped Ed25519 deploy key stored only on the VPS. The registered deploy-key title is `simplylucy-vps`. It has write access to the private SimplyLucy repository but no account-wide or other-repository access.

The private key must never leave `~/.ssh/simplylucy_github`. Revoke the `simplylucy-vps` deploy key in GitHub immediately if the VPS is rebuilt, retired, or suspected compromised.

Verified operations:

- authenticated fetch;
- clean `main` tracking `origin/main`;
- authenticated push dry run;
- private Tailscale SSH access.

## Web surface partitions

The VPS has separated web-surface directories under `/srv/simplylucy`:

- `/srv/simplylucy/landing-pages` for static quick landing pages.
- `/srv/simplylucy/assistant` for the future OpenClaw + Focusa-backed SimplyLucy Assistant, with separate `public`, `config`, `state`, and `logs` directories.

Nginx is installed and active for placeholder landing-page hosting. UFW allows public HTTP/HTTPS, and Cloudflare-proxied apex and `www` records for Lucy domains route as documented in `docs/vps-web-surfaces.md`. The Assistant partition is approved for a static authenticated Action Inbox preview at `assistant.simplylucy.app` behind Cloudflare Access; it must not expose live OpenClaw, OpenMessage, MCP, Focusa, Gog, or shell capabilities until separate service policy and auth checks are complete. See `docs/vps-web-surfaces.md`, `docs/simplylucy-action-inbox-mvp.md`, `docs/assistant-auth-architecture.md`, and `docs/public-assistant-ui-deployment.md`.

## Firewall

UFW is enabled with default-deny inbound policy. Allowed inbound paths are:

- Tailscale UDP transport;
- traffic arriving on `tailscale0`.

Public TCP/22 is blocked and independently verified unreachable.

## Pi workspace

After authorizing an approved model provider on the VPS, launch the three-session tmux workspace:

```bash
cd ~/SimplyLucy
./scripts/open-vps-pi-workspace.sh
```

Windows can reach it through:

```powershell
& "C:\Program Files\Tailscale\tailscale.exe" ssh ubuntu@simplylucy-vps
```

Provider credentials are not copied from the Windows `auth.json`; use Pi `/login` on the VPS or approved runtime secret injection.

## Pending configuration

- Register, sync, and unlock `rbw` using a Bitwarden personal API key.
- Configure a separate encrypted Gog headless keyring and authorize the VPS; the Windows Gog grant must not be copied as plaintext.
- Create/store a least-privilege Cloudflare DNS API token and inject it at runtime for direct DNS API/`cfcli` use; Wrangler OAuth is available for Wrangler-supported operations.
- Authorize an approved Pi provider on the VPS.
- Deploy the static authenticated Action Inbox preview only after Cloudflare Access, DNS, nginx, verification, and rollback are documented; add approved always-on agent services only after their secret-injection and resource policies are documented.
