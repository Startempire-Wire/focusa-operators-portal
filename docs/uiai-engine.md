# UIAI Engine Runtime

## Installed runtime

- Primary host: SimplyLucy cloud VPS
- Local endpoint: `http://127.0.0.1:7456`
- Health: `/health`
- Browser health: `/api/health/browser`
- Executable: `/home/ubuntu/.local/bin/uiai-engine`
- Startup: enabled per-user systemd unit `uiai-engine.service` with automatic restart
- Configuration: protected local file `/home/ubuntu/.config/simplylucy-uiai/engine.yaml`
- Unattended wrapper: `/home/ubuntu/.openclaw/workspace/lucy-background/cloud-uiai.py`

The cloud runtime is the required primary browser route for SimplyLucy workers. Run
`cloud-uiai.py health` before QA, and use `cloud-uiai.py capture` for bounded App/VIP
screenshots. A browser state of standby or idle-off is healthy when current capacity
is available because Chromium starts on demand. Windows remains an optional,
explicitly selected endpoint and is not the fallback for unattended cloud work.

## Unattended capture

```bash
/home/ubuntu/.openclaw/workspace/lucy-background/cloud-uiai.py health
/home/ubuntu/.openclaw/workspace/lucy-background/cloud-uiai.py capture \
  https://simplylucy.app/ --label app-mobile --width 390 --height 844
```

The wrapper restricts capture targets to approved SimplyLucy/Agil Tax HTTPS hosts,
verifies the UIAI screenshot receipt, stores the exported file with private
permissions, and closes the browser session. Inspect the resulting image before
claiming rendered acceptance. For multi-step sessions, discover the current API via
`/api/tools/agent-card`, use diagnostics after failures, and close every session.

## Windows-specific historical fixes

The focused patch is preserved at `patches/uiai-engine-windows-runtime.patch` and covers:

1. Cross-platform filesystem-root termination in FPV registry discovery. The original loop never terminated at a Windows drive root.
2. Discovery of installed Chrome/Edge binaries on Windows.
3. Direct Rod launch without the leakless helper on Windows, where endpoint security can block debugger handoff.
4. Windows-aware browser timeout cleanup with `taskkill`.
5. Windows browser-process liveness checks with `tasklist` instead of Unix signal `0`.

Temporary startup diagnostics were removed before generating the patch.

## Verification

- Go route tests pass.
- Focused vision tests pass on Windows.
- The command binary builds successfully.
- Engine startup returns healthy.
- A real browser session opened `https://example.com`, produced an accessibility snapshot, and closed successfully.

## Upstream status

Pull request opened: [WPUIAI/uiai-engine#151](https://github.com/WPUIAI/uiai-engine/pull/151).

The PR includes focused regression tests for filesystem-root termination and process liveness in addition to the runtime fixes. Its current AppVeyor check is failing and requires follow-up before merge.

Google OAuth provider-auth failure is tracked in [WPUIAI/uiai-engine#152](https://github.com/WPUIAI/uiai-engine/issues/152). A live Windows reproduction showed Google's “browser or app may not be secure” rejection after identifier submission. The session exposed an incoherent macOS Chrome 114 user agent with `Win32` platform and `navigator.webdriver=true`. The issue proposes a provider-compliant operator/default-browser handoff, coherent identity enforcement, typed recovery, and authorized existing-browser adoption rather than relying on stealth as a bypass. The immediate Gog authorization succeeded through official installed Chrome, not the rejected UIAI session.

EPWA/Evidence PWA is tracked upstream as the desired durable browser/UI verification path. The readiness gates currently monitored by SimplyLucy are:

- [WPUIAI/uiai-engine#106](https://github.com/WPUIAI/uiai-engine/issues/106) — durable shareable Browser QA Evidence PWA.
- [WPUIAI/uiai-engine#133](https://github.com/WPUIAI/uiai-engine/issues/133) — EPWA completion callgraph.

SimplyLucy schedules a local readiness check because AGENTS.md should not permanently point agents at interim UIAI browser captures once EPWA is available. The scheduled check only logs readiness; it does not modify AGENTS.md, stage, commit, or push. When both readiness gates close, a lead agent must review and manually promote the rule. Generated evidence and sensitive content remain uncommitted.

## Remaining work

- Respond to upstream review and the failing AppVeyor check on PR #151.
- Track and help validate the operator-browser/provider-auth path in issue #152.
- Replace the local build after an upstream release contains the fixes.
- Review the EPWA readiness-check result when upstream issues #106 and #133 close, then manually update AGENTS.md, sync Beads, commit, and push.
