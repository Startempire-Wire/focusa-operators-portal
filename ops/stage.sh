#!/bin/sh
# Stage a reviewed clean build, refusing unpublished changes. Does not switch production.
set -eu
umask 077
root=$1
branch=$(git symbolic-ref --short HEAD)
rev=$(git rev-parse HEAD)
test -z "$(git status --porcelain --untracked-files=normal -- portal ops)"
test "$(git ls-remote origin "refs/heads/$branch" | cut -f1)" = "$rev"
test -f portal/app/build/today.html
test -d "$root/installation"
dest=$root/releases/$rev
mkdir -p "$root/releases"
test ! -e "$dest"
mkdir "$dest"
git archive --format=tar -o "$dest/source.tar" "$rev" portal ops
tar -xf "$dest/source.tar" -C "$dest"
mkdir -p "$dest/portal/app/build"
cp -R portal/app/build/. "$dest/portal/app/build/"
printf '%s\n' "$rev" >"$dest/commit"
node "$dest/ops/prepare.mjs" "$root/installation" "$rev"
printf '%s\n' "$dest"
