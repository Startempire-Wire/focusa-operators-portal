# Secure Access Runbook

## Principles

- Do not commit plaintext passwords, API keys, private keys, recovery codes, or session tokens.
- Use Bitwarden CLI (`bw`) on native Windows and `rbw` on Linux nodes. The VPS has `rbw` installed but registration/unlock still requires a Bitwarden personal API key.
- Secrets may be retrieved at execution time into process memory or short-lived environment variables only.
- If a key file is required for SSH, create it under `%USERPROFILE%\.ssh` with restricted permissions and never add it to git.

## Current Windows Secret Tooling

- `bw` installed at `%USERPROFILE%\.local\bin\bw.exe`.
- `rbw` native Windows install was attempted but `rbw 1.15.0` currently fails to compile on native Windows because its dependency graph includes Unix-only `daemonize` code. Use WSL/Linux for rbw, or continue with `bw` on this host.

## Bitwarden Login

Interactive login only:

```powershell
bw login <email>
bw unlock --raw
bw sync
bw list items --search "VPS"
```

Do not paste session keys into tracked files. For a single shell session:

```powershell
$env:BW_SESSION = bw unlock --raw
```

## VPS Access Pattern

The VPS is enrolled as `simplylucy-vps`. Public TCP/22 is blocked by UFW after successful private-path verification.

Preferred access:

```powershell
& "C:\Program Files\Tailscale\tailscale.exe" ping simplylucy-vps
& "C:\Program Files\Tailscale\tailscale.exe" ssh ubuntu@simplylucy-vps "hostname; id -un"
```

Rules:

1. Prefer the stable Tailscale name rather than the public address.
2. Complete Tailscale's web identity recheck when required by tailnet policy.
3. Retrieve fallback/recovery credentials from Bitwarden only at runtime.
4. Keep public SSH closed; use OVH console/rescue only for Tailscale recovery.
5. If a private key is later required, store it under `%USERPROFILE%\.ssh` with restricted permissions and never add it to Git.
