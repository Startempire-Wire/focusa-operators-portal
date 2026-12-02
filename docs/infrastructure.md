# SimplyLucy Living Infrastructure

> **Living document:** update this file whenever a machine, network relationship, core service, credential flow, repository policy, or integration changes. Do not allow implementation and this document to drift.

Last verified: **2026-09-04 21:09 UTC**

## High-level topology

```text
                              SimplyLucy
                                  |
          +-----------------------+------------------------+
          |                       |                        |
          v                       v                        v
 +------------------+    +-------------------+    +-------------------+
 | Windows control  |    | Private GitHub    |    | Bitwarden vault   |
 | workstation      |    | SimplyLucy/main   |    |                   |
 |                  |    |                   |    | bw + Windows DPAPI|
 | Windows Terminal |--->| reviewed commits  |    | Linux rbw pending |
 | multiple Pi      |    | 30-minute push    |    +---------+---------+
 | br task tracking |    | + sign-in push    |              |
 | UIAI browser     |    +-------------------+              |
 | Gog + Google OAuth|                                      |
 +--------+---------+                                       |
          |                                                  |
          |              Tailscale private mesh              |
          +==================================================+
          |                                                  |
          v                                                  v
 +------------------+                              +-------------------+
 | UIAI Engine      |---- authenticated portal --->| OVH Ubuntu VPS    |
 | loopback only    |                              | simplylucy-vps    |
 | browser healthy  |                              |                   |
 +------------------+                              | Tailscale + SSH   |
                                                   | Gog installed     |
                                                   | OAuth/rbw pending |
                                                   +---------+---------+
                                                             |
                                                             v
                                                   +-------------------+
                                                   | Google services   |
                                                   | Windows: active   |
                                                   | VPS: pending      |
                                                   +-------------------+
```

## Machine inventory

| Machine | Role | Platform | Tailscale | Core tooling | Status |
| --- | --- | --- | --- | --- | --- |
| `ats-coronaoffice1` | Control workstation and interactive Pi host | Windows 10 Home, build 19045 | Enrolled; `100.66.251.51` | Pi `0.84.4`, Windows Terminal `1.24.11911.0`, Go `1.26.7`, `br 0.5.7`, `bw 2026.7.0`, UIAI, Gog `0.38.1`, Google Cloud SDK `582.0.0`, Git/GitHub CLI | Operational; Google Workspace connected; version gaps tracked in `docs/software-inventory.md` |
| `simplylucy-vps` | Linux automation and always-on services | Ubuntu 26.04 LTS on OVH | Enrolled; `100.103.77.57`; mesh ping and Tailscale SSH verified | Tailscale, Git, `br 0.5.7`, Gog, rbw, Node 22, Pi 0.84.4, tmux, Wrangler, `cfcli` | Operational; private repo cloned with scoped deploy key; Pi provider auth pending; Cloudflare DNS tooling installed; UFW default-deny, public SSH blocked |

Future machines must be added to this table when enrolled, including role, stable Tailscale name, platform, and verification status. Never record auth keys, passwords, private keys, or node-state files here.

## Core systems

| System | Location | State | Notes |
| --- | --- | --- | --- |
| SimplyLucy repository | GitHub `agiltax-cloud/SimplyLucy` | Operational, **private** | `main` is the current default branch |
| Reviewed-commit push schedule | Windows Task Scheduler + Startup shortcut | Operational | Every 30 minutes and at sign-in; never auto-stages or auto-commits |
| Beads Rust | Windows and VPS workspaces | Operational | `br 0.5.7`; portable issues tracked in `.beads/issues.jsonl`; runtime DB ignored |
| Bitwarden | Vault + Windows DPAPI session | Partial | `bw` operational on Windows; checksum-verified `rbw 1.15.0` installed on Linux, with personal API-key registration pending |
| UIAI Engine | Windows loopback `127.0.0.1:7456` | Operational | Startup installed; browser smoke passed; Windows fixes submitted as PR #151; Google OAuth/operator-browser gap filed as issue #152 |
| Google Workspace / Gog | Windows operational; VPS pending | Partial | Project `simplylucy-executive-2026`; published Desktop OAuth app; `agiltax@gmail.com` alias `lucy`; Gmail, Calendar, Drive, Contacts, Docs, and Sheets calls verified; Gog `0.38.2` upgrade and VPS encrypted keyring/authorization pending |
| Executive-context audit | Protected Windows local state + sanitized repository docs | Expanded provisional | Sent metadata inventory `6,554`; business discovery sample `4,300` plus separate `60`-message holdout; all `45` Google Docs, `121` tabs across `69` Sheets, and `36` PDF/Office/CSV files reviewed where extraction was possible; targeted Drive/Calendar and recent-thread reviews complete; raw corpus and evidence mappings remain outside Git |
| Social-media platform audit | Protected Windows local state + sanitized repository docs | Provisional; publishing disabled | Google evidence and metadata for `395` Bitwarden items screened without secret retrieval; platform/account map, content pillars, access gaps, and schedule-readiness controls documented; official account ownership and native analytics pending |
| Chief of Staff strategy | `docs/chief-of-staff-operating-strategy.md` + planned private `/strategy` view | Canonical v0.1; UI pending | Defines strategy hierarchy, control loop, pillars, portfolio priorities, worker packets, decision rights, cadence, WIP limits, scorecard, and UI information architecture; curated Markdown viewer tracked in `simplylucy-1qv` |
| Cloudflare DNS tooling | VPS CLI; Pi skills on Windows and VPS | Partial | Wrangler `4.127.1` authenticated on VPS via Cloudflare OAuth (`4.128.0` upgrade pending); VPS has current `cfcli`/`cloudflare-cli 6.2.0`; Cloudflare Skills installed for Pi on both nodes; DNS changed through authenticated Dashboard browser session; least-privilege API token pending for direct DNS/`cfcli` workflows |
| VPS web surfaces | VPS `/srv/simplylucy` | Operational placeholders | Nginx active; public 80/443 allowed; Cloudflare-proxied apex and `www` records resolve publicly and return HTTPS 200 for all three domains; Assistant partition remains placeholder-only |
| Focusa | Windows loopback `127.0.0.1:8787` | Base runtime operational | CLI, daemon, and TUI `0.9.183` verified; `0.9.184` upgrade pending; startup installed; Windows detach fix submitted as upstream PR #495; authority entitlement and Pi extension pending |
| Tailscale mesh | Windows and VPS | Operational | Both peers enrolled; private ping and Tailscale SSH verified; VPS public TCP/22 blocked |

## Trust and credential flow

```text
Human authorization
       |
       +--> Bitwarden vault
       |       +--> bw session protected by Windows DPAPI
       |       +--> runtime-only VPS/portal credential retrieval
       |       +--> future rbw on Linux
       |
       +--> OAuth consent
               +--> Gog token in Windows Credential Manager
               +--> encrypted Gog file keyring on headless Linux

Git receives documentation and sanitized automation only.
Git never receives passwords, OAuth tokens, auth keys, sessions, or keyring data.
```

## Operational rules

1. Prefer Tailscale names and addresses for machine-to-machine administration.
2. Keep services loopback-only unless a documented Tailscale access path is required.
3. Retrieve secrets at runtime from Bitwarden or an approved protected keyring.
4. Keep the GitHub repository private unless the Engineer explicitly approves a publication review.
5. Review and scan every commit; scheduled automation may push but never stage or commit.
6. Preserve Lucy's delegated executive-assistant capabilities. Scope each assignment explicitly, protect credentials, wrap untrusted content, and require auditability/recoverability rather than imposing an unrequested global read-only policy.
7. Track infrastructure work and blockers in Beads.
8. Update this document in the same commit as an infrastructure change.

## Required update triggers

Update this document whenever any of the following occurs:

- a machine is enrolled, renamed, retired, or changes role;
- a Tailscale address, tag, ACL/grant, SSH policy, or connectivity state changes;
- a core tool is installed, removed, upgraded, or becomes unhealthy;
- a new external service or OAuth integration is authorized;
- credential storage or secret-delivery architecture changes;
- repository visibility, branch policy, or backup cadence changes;
- an item moves between pending and operational.

After editing, update the **Last verified** timestamp, synchronize Beads, commit, and push.

## Immediate next work

1. Review and iterate the canonical Chief of Staff strategy; select the first three portfolio-level outcomes.
2. Integrate active Svelte lanes, then implement the curated private `/strategy` Markdown viewer (`simplylucy-1qv`) and daily planner/orchestration layer (`simplylucy-q7m`) in isolated worktrees.
3. Review the expanded Executive Context and social-platform outputs: confirm portfolio status, official platform accounts/handles, administrators, MFA/recovery ownership, brand-channel architecture, and candidate open loops before any external follow-up or publishing.
4. Upgrade the version gaps recorded in `docs/software-inventory.md` in controlled batches and re-run dependent health/auth checks.
5. Configure the VPS encrypted Gog keyring and runtime secret injection.
6. Register and unlock `rbw` on the VPS using a Bitwarden personal API key.
7. Create and store a least-privilege Cloudflare DNS API token, then verify zone/DNS listing from the VPS.
8. Decide the domain/subdomain and service policy for the OpenClaw + Focusa-backed SimplyLucy Assistant.
9. Activate the Focusa authority entitlement and configure its Pi extension/Silent Sessions.
10. Respond to failing CI/review on UIAI PR #151 and Focusa PR #495; track the UIAI Google OAuth gap in issue #152.
