#!/usr/bin/env bash
set -euo pipefail

session="${1:-simplylucy}"
root="${SIMPLYLUCY_ROOT:-$HOME/SimplyLucy}"

command -v tmux >/dev/null || { echo "tmux is required" >&2; exit 1; }
command -v pi >/dev/null || { echo "pi is required" >&2; exit 1; }
[[ -d "$root/.git" ]] || { echo "SimplyLucy repository not found at $root" >&2; exit 1; }

if ! tmux has-session -t "$session" 2>/dev/null; then
  tmux new-session -d -s "$session" -n control -c "$root" "pi --name vps-control; exec bash"
  tmux new-window -t "$session" -n operations -c "$root" "pi --name vps-operations; exec bash"
  tmux new-window -t "$session" -n research -c "$root" "pi --name vps-research; exec bash"
  tmux select-window -t "$session:control"
fi

exec tmux attach-session -t "$session"
