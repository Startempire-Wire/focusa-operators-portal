# SimplyLucy Workspace

Primary workspace for SimplyLucy, Lucy's executive-assistant operating environment.

## Security rules

- Never commit plaintext passwords, API keys, private keys, recovery codes, session tokens, or credential exports.
- Accept authorized temporary credentials without unnecessary friction, but consume them through secure runtime channels and do not reproduce them.
- Use Bitwarden for secrets. Native Windows uses `bw`; the VPS has `rbw` installed and awaits personal-API-key registration.
- Keep runtime state and logs local and ignored. Commit only sanitized operational documentation.
- Preserve Lucy's delegated executive-assistant authority while using scoped assignments, protected credentials, audit trails, and recoverability for consequential actions.

## Documentation

- [Living infrastructure overview](docs/infrastructure.md)
- [Software version inventory](docs/software-inventory.md)
- [Bootstrap status](docs/bootstrap-status.md)
- [Secure access](docs/secure-access.md)
- [Tailscale mesh](docs/tailscale-mesh.md)
- [VPS automation node](docs/vps-node.md)
- [VPS web surfaces](docs/vps-web-surfaces.md)
- [Multi-agent implementation plan](docs/multi-agent-implementation-plan.md)
- [SimplyLucy PWA + OpenClaw roadmap](docs/simplylucy-pwa-openclaw-roadmap.md)
- [Chief of Staff operating strategy](docs/chief-of-staff-operating-strategy.md)
- [Strategy and Markdown knowledge viewer](docs/strategy-markdown-viewer.md)
- [SimplyLucy Action Inbox MVP](docs/simplylucy-action-inbox-mvp.md)
- [Assistant auth architecture](docs/assistant-auth-architecture.md)
- [Public assistant UI deployment](docs/public-assistant-ui-deployment.md)
- [Voice-first assistant architecture](docs/voice-first-assistant-architecture.md)
- [OpenClaw business-partner interface](docs/openclaw-business-partner-interface.md)
- [Global customer interaction](docs/global-customer-interaction.md)
- [OpenClaw adapter evaluation for Svelte PWA](docs/openclaw-adapter-evaluation-svelte-pwa.md)
- [Google Workspace with Gog CLI](docs/google-workspace.md)
- [Executive context and voice audit](docs/executive-context-audit.md)
- [Expanded validated provisional Lucy voice profile](docs/lucy-voice-profile.md)
- [Expanded business portfolio map](docs/business-portfolio.md)
- [Ecommerce activity deep dive](docs/ecommerce-activity.md)
- [Social media platform audit](docs/social-media-platform-audit.md)
- [Social media operations and schedule readiness](docs/social-media-operations.md)
- [Expanded relationship architecture](docs/relationship-map.md)
- [Expanded open-loop and portfolio-governance register](docs/open-loop-register.md)
- [Cloudflare DNS management](docs/cloudflare-dns.md)
- [Focusa runtime](docs/focusa.md)
- [UIAI Engine runtime](docs/uiai-engine.md)
- [Version-control and push cadence](docs/version-control.md)
- [Windows Terminal and Multi-Pi](docs/windows-terminal.md)
- [Remote management removal](docs/remote-management-removal.md)

## Task management

```powershell
br ready
br list
br update <id> --status in_progress
# only close actions after completion + verification
br close <id> --reason "Completed with verification"
br sync --flush-only
```

Beads state is stored in `.beads/`, with Git-friendly issue records committed as appropriate.
