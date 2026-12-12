#!/bin/sh
# Run immediately after reviewing and committing each change. Never stage secrets or auto-merge.
set -eu
branch=$(git symbolic-ref --short HEAD)
case "$branch" in main|master) echo "Use a reviewed topic branch." >&2; exit 1;; esac
test "$(git remote get-url --push origin)" = "$1" || { echo "Unexpected publication target" >&2; exit 1; }
test -z "$(git status --porcelain --untracked-files=normal -- portal ops)"
rev=$(git rev-parse HEAD)
git push origin "$rev:refs/heads/$branch"
test "$(git ls-remote origin "refs/heads/$branch" |cut -f1)" = "$rev"
printf '%s\n' "$rev"
