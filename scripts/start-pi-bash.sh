#!/usr/bin/env bash
set -euo pipefail

export PATH="/c/Users/preem/AppData/Local/pi-node/current/node-v22.23.2-win-x64:/c/Users/preem/.local/bin:/c/Users/preem/.cargo/bin:/c/Program Files/Go/bin:/c/Program Files/GitHub CLI:/c/Program Files/Tailscale:$PATH"
export PI_CACHE_RETENTION=long
export EDITOR=notepad.exe
export VISUAL=notepad.exe
cd /c/Users/preem/SimplyLucy

mode="${1:-new}"
name="${2:-}"
args=()
case "$mode" in
  continue) args+=(--continue) ;;
  resume) args+=(--resume) ;;
  new) ;;
  *) echo "Usage: start-pi-bash.sh [new|continue|resume] [session-name]" >&2; exit 2 ;;
esac
if [[ -n "$name" ]]; then args+=(--name "$name"); fi
exec pi "${args[@]}"
