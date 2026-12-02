# SimplyLucy Bootstrap Status

## Working

- Git workspace initialized at `C:\Users\preem\SimplyLucy`.
- Upstream configured as `https://github.com/agiltax-cloud/SimplyLucy`.
- GitHub CLI authenticated as `agiltax-cloud` using device verification.
- Tailscale connected as `ats-coronaoffice1` (`100.66.251.51`) on the `agiltax-cloud.github` tailnet.
- Beads Rust (`br 0.5.7`) installed on Windows and VPS and initialized.
- Bitwarden CLI (`bw 2026.7.0`) authenticated and synchronized.
- Bitwarden session protected outside the repository with Windows DPAPI.
- Go `1.26.7`, Rust/Cargo, GitHub CLI, and Windows Terminal installed. Go `1.27.0` is the current stable release; its Windows upgrade remains pending after an installer transaction failed to complete.
- UIAI Engine source compiled to a local Windows executable and healthy on `127.0.0.1:7456`.
- UIAI browser sessions work on Windows after local cross-platform startup and Chrome-liveness fixes.
- OVH VPS discovered, first-login password rotated into Bitwarden, and SSH verified as the `ubuntu` user.
- Both machines are enrolled in Tailscale; private mesh ping and Tailscale SSH identity verification are complete.
- VPS UFW is default-deny inbound, allows Tailscale transport/mesh traffic, and blocks public TCP/22.
- Private SimplyLucy repository cloned on the VPS using a verified repository-scoped deploy key; fetch and push dry run succeed.
- VPS agent tooling installed: Node.js `22.22.1`, Pi `0.84.4`, and tmux `3.6`; model-provider authorization remains pending.
- Gog CLI `v0.38.1` is checksum-verified and installed on Windows and the VPS; `v0.38.2` is available. Google Cloud SDK `582.0.0` is installed/authenticated on Windows; `583.0.0` is available.
- Dedicated Google Cloud project `simplylucy-executive-2026`, published OAuth app, and Desktop client configured for `agiltax@gmail.com`.
- Windows Gog OAuth is operational for Gmail, Calendar, Drive, Contacts, Docs, and Sheets; refresh and non-destructive API checks pass, with secrets stored in the Windows keyring.
- Initial voice audit inventoried 6,554 Sent messages, analyzed a protected 300-message stratified sample with six read-only workers, and passed a separate 60-message holdout; validated provisional profile is in `docs/lucy-voice-profile.md`.
- Cross-service executive-context audit inventoried Calendar, Drive, Contacts, and recent Gmail metadata; business discovery now covers 4,300 sampled Sent messages plus a separate 60-message holdout, all 45 Google Docs, bounded previews of all 121 tabs across 69 Google Sheets, and all 36 PDF/Office/CSV Drive files where extraction was possible. Expanded business, ecommerce, relationship, recurrence, voice, and open-loop outputs are published with private evidence retained outside Git.
- Read-only social-platform audit screened all protected evidence plus 395 Bitwarden item-metadata records; platform/account signals, brand-channel mapping, content pillars, access/security gaps, and schedule-readiness controls are documented without retrieving credentials or changing accounts.
- Canonical Chief of Staff strategy v0.1 now defines the portfolio control loop, strategic pillars, prioritization, worker assignment packets, decision rights, operating cadence, WIP limits, scorecard, and UI shape; private `/strategy` viewer and daily orchestration implementation are queued.
- Native Linux `rbw 1.15.0` is checksum-verified and installed on the VPS.
- Focusa CLI, daemon, and TUI `0.9.183` are built; loopback health, operator status, and TUI self-test are verified. Upstream `0.9.184` is available.
- Focusa startup is installed with a Windows worker-stack mitigation; the focused Windows detach patch is preserved for upstreaming.
- Focusa, UIAI Engine, Gog CLI, and beads_rust sources cloned under ignored `repos/`.
- Remote MSP/control software removed as documented separately.
- Three-pane Windows Terminal/Pi validation completed; four-pane launcher available.
- Installed/latest version comparisons and pending upgrades are tracked in `docs/software-inventory.md`.

## Partial or blocked

### Native rbw

`rbw 1.15.0` is Linux/Unix-oriented. Native Windows compilation reaches Unix-only `daemonize` code, so Windows continues using official Bitwarden CLI with DPAPI-protected session state. The checksum-verified Linux release is installed on the VPS. Registration, sync, and unlock are pending a Bitwarden personal API key.

### UIAI Engine upstreaming

The local Windows runtime and browser automation are healthy. Windows runtime fixes and focused tests are submitted as [WPUIAI/uiai-engine#151](https://github.com/WPUIAI/uiai-engine/pull/151); its AppVeyor check is currently failing and needs upstream follow-up. Google OAuth rejection and a provider-compliant operator-browser handoff are tracked in [WPUIAI/uiai-engine#152](https://github.com/WPUIAI/uiai-engine/issues/152).

### Google Workspace

Windows integration is operational for `agiltax@gmail.com`: the dedicated Cloud project, enabled APIs, published OAuth app, Desktop client, Windows keyring, Gog alias `lucy`, token refresh, and all six non-destructive service checks are verified. The VPS has Gog installed but still needs a separately protected headless keyring and authorization after `rbw` setup. See `docs/google-workspace.md`.

### Focusa entitlement and upstreaming

The base Windows runtime is operational at `127.0.0.1:8787`. Licensed Workpoints, Evidence, Silent Sessions, and contract surfaces remain blocked until an authority-issued entitlement is activated. The Pi extension should be configured after activation. The Windows detached-process fix is submitted as [Startempire-Wire/focusa#495](https://github.com/Startempire-Wire/focusa/pull/495); its AppVeyor check is currently failing and the worker-stack root cause still needs upstream resolution.

## Security posture

- Plaintext secrets are excluded from Git.
- Runtime logs, binaries, cloned upstream repositories, state, DPAPI sessions, private keys, and environment files are ignored.
- Secret retrieval is performed at runtime through Bitwarden.
- Trend Micro remains active as the sole registered antivirus.
