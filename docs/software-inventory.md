# Software Version Inventory

Last audited: **2026-09-02 19:35 UTC**

The operating standard is the most recent stable production release from an authoritative source, with signatures/checksums and post-upgrade health checks. Previews and nightlies require explicit approval. An installed tool can remain temporarily behind only when the gap and remediation are documented.

## Windows control workstation

| Component | Installed | Latest stable observed | State |
| --- | --- | --- | --- |
| Windows | Windows 10 Home, build 19045 | Host-constrained | Installed OS; platform lifecycle review remains separate |
| Windows Terminal | `1.24.11911.0` | `1.24.11911.0` | Current |
| Chrome | `151.0.7922.174` | `152.0.7977.65` | Upgrade pending |
| Pi | `0.84.4` | `0.84.4` | Current |
| Go | `1.26.7` | `1.27.0` | Upgrade pending; prior MSI transaction did not complete |
| Rust compiler/Cargo (GNU) | `1.98.0` | `1.98.0` | Current; `rustup` self-update `1.29.1` pending and MSVC toolchain should be aligned |
| Git for Windows | `2.55.0.windows.5` | Winget reports `2.55.0.3` package | Installed build is current/newer than catalog package revision |
| GitHub CLI | `2.98.0` | `2.98.0` | Current |
| Tailscale | `1.102.3` | `1.102.3` | Current |
| Beads Rust | `0.5.7` | `0.5.7` | Current |
| Bitwarden CLI | `2026.7.0` | npm reports `2026.8.0`; Winget CLI reports `2026.7.0` | Authoritative-source reconciliation and upgrade pending |
| Gog CLI | `0.38.1` | `0.38.2` | Upgrade pending; current OAuth/keyring state must be preserved |
| Google Cloud SDK | `582.0.0` | Winget reports `583.0.0` | Upgrade pending |
| Focusa CLI/daemon/TUI | `0.9.183` | `0.9.184` | Rebuild/upgrade pending; preserve Windows patch and stack mitigation |
| UIAI Engine | Local source build | No stable installed release identifier | Healthy local build; PR #151 and issue #152 pending upstream |

## VPS automation node

| Component | Installed | Latest stable observed | State |
| --- | --- | --- | --- |
| Ubuntu | `26.04 LTS` | Distribution-managed | Current installed LTS |
| Pi | `0.84.4` | `0.84.4` | Current; provider authorization pending |
| Node.js | `22.22.1` | Current `26.8.1`; latest LTS `24.20.0` | Upgrade target/compatibility decision pending |
| Gog CLI | `0.38.1` | `0.38.2` | Upgrade and protected VPS authorization pending |
| Beads Rust | `0.5.7` | `0.5.7` | Current |
| rbw | `1.15.0` | `1.15.0` | Current; registration/unlock pending |
| Tailscale | `1.102.3` | `1.102.3` | Current |
| tmux | `3.6` | `3.6` | Current |
| Wrangler | `4.127.1` | `4.128.0` | Upgrade pending; preserve OAuth state |
| cloudflare-cli / `cfcli` | `6.2.0` | `6.2.0` | Current |
| Git | `2.53.0` | Distribution-managed | Installed Ubuntu package |
| nginx | `1.28.3` (Ubuntu) | Distribution-managed | Active; public placeholder service healthy |

## Verification sources

Latest versions were checked against the relevant official release endpoint or package catalog, including Go's release service, npm, GitHub Releases, Node.js distribution metadata, Winget, and Rustup. Package-catalog lag is called out rather than silently treating a catalog version as latest.

## Upgrade rules

1. Upgrade one shared runtime or credential-bearing CLI at a time.
2. Preserve and back up protected configuration/keyring state without exporting plaintext secrets.
3. Verify the binary version, signature/checksum, and expected executable path.
4. Re-run dependent health checks: UIAI, Focusa, Gog auth doctor/service calls, Tailscale connectivity, and VPS web checks as applicable.
5. Update this inventory and `docs/infrastructure.md` in the same reviewed commit.
