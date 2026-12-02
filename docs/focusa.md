# Focusa Runtime

## Installed components

- Focusa CLI `0.9.183`
- Focusa daemon `0.9.183`
- Focusa TUI `0.9.183`
- Latest upstream release observed: `0.9.184` (upgrade/rebuild pending)
- Local API: `http://127.0.0.1:8787`
- Startup: per-user Windows Startup shortcut invoking `scripts/start-focusa.ps1`

Binaries are local generated artifacts under ignored `bin/`.

## Verification

Verified behaviors:

- `/v1/health` returns `status: ok`.
- `focusa status operator --json` reports a healthy runtime.
- `focusa-tui --headless-self-test --json` completes and sees daemon health.
- Persistence reports no write failures.

Full doctor readiness remains blocked by an unactivated authority entitlement. Base runtime health is separate from licensed Workpoints, Evidence, Silent Sessions, and related mutation surfaces.

## Windows compatibility

The source build exposed an unguarded Unix-only `CommandExt::process_group` call in detached background-job startup. The local source uses:

- Unix process groups on Unix;
- `CREATE_NEW_PROCESS_GROUP | CREATE_NO_WINDOW` creation flags on Windows.

The focused patch is preserved at `patches/focusa-windows-bg-detach.patch`. Pull request [Startempire-Wire/focusa#495](https://github.com/Startempire-Wire/focusa/pull/495) is open upstream.

A deeper doctor probe also exhausted the default Tokio worker stack on Windows. The durable startup script sets:

```text
RUST_MIN_STACK=16777216
```

With that setting, status, doctor, TUI self-test, and subsequent health probes complete without crashing the daemon. This mitigation should be replaced with an upstream root-cause fix if recursion or oversized stack frames are identified.

## Remaining work

1. Upgrade/rebuild Focusa to `0.9.184` while preserving and retesting the Windows compatibility changes.
2. Obtain and activate an authority-issued Focusa entitlement.
3. Install/configure the Pi extension after entitlement activation.
4. Diagnose and respond to the failing AppVeyor check and upstream review on the Windows detached-process pull request.
5. Diagnose the worker stack requirement and upstream a bounded fix.
6. Re-run full doctor and contract proof after activation.
