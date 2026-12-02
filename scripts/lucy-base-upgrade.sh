#!/bin/bash
# Lucy base upgrade for focusa-operators-portal — backwards-compatible portable.
# Read-only toward Lucy: this script NEVER contacts her box. It works from a
# local clean drop dir ( Option A: extracted `git archive` app/ tree; Option B:
# verified live-build mirror core). Fetching that drop is a separate manual
# read-only step (rsync from /srv/simplylucy/assistant/current, or git archive
# of the pinned base). No SSH, no chmod, no sudo, no pushes inside this script.
#
# Usage:
#   scripts/lucy-base-upgrade.sh <drop-dir> <release-id> <base-commit>
# Example:
#   scripts/lucy-base-upgrade.sh /tmp/lucy-new/app 1f9c67e 1f9c67e20fffbe17c0d0765eafe1ad512212161d
set -euo pipefail
DROP="${1:?drop dir required}"; RELEASE="${2:?release id required}"; BASE="${3:?base commit required}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY=/data/wirebot/deploy/focusa-operators-portal
BRAND_EXCEPTION="static/brand.json"

echo "== 1. Verify drop: no Lucy docs/secrets/state =="
if [ -e "$DROP/../docs" ] || [ -e "$DROP/../secrets" ] || [ -e "$DROP/../state" ] || [ -e "$DROP/../backups" ] || [ -e "$DROP/../logs" ]; then
  echo "REFUSED: drop dir must be app/ core only (no docs/secrets/state/backups/logs)"; exit 1
fi
if grep -rniE '(sk-[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|xox[bap]-[A-Za-z0-9-]+)' "$DROP" 2>/dev/null | grep -v -E 'node_modules|\.d\.ts' | head -n 5; then
  echo "REFUSED: possible secret values in drop"; exit 1
fi
echo "drop clean"

echo "== 2. Stage repo app/ from drop, preserving brand exception =="
cp "$REPO/app/$BRAND_EXCEPTION" /tmp/brand.keep 2>/dev/null || echo "NO-BRAND-YET"
rm -rf "$REPO/app"
cp -r "$DROP" "$REPO/app"
if [ -f /tmp/brand.keep ]; then mkdir -p "$REPO/app/static"; cp /tmp/brand.keep "$REPO/app/$BRAND_EXCEPTION"; fi

echo "== 3. Verify: staged app/ == drop, except brand files =="
DIFF_OUT="$(diff -rq "$DROP" "$REPO/app" || true)"
echo "$DIFF_OUT" | grep -v "brand.json" || true
LEFT="$(echo "$DIFF_OUT" | grep -v "brand.json" | grep -c . || true)"
if [ "$LEFT" != "0" ]; then echo "REFUSED: staged app/ differs from drop beyond brand exception"; exit 1; fi
echo "staged app/ == drop except brand files"

echo "== 4. Brand carry-forward =="
[ -f "$REPO/app/$BRAND_EXCEPTION" ] || { echo "restoring brand defaults from config/portal.json"; cp "$REPO/config/portal.json" /tmp/p.json; python3 -c "import json;d=json.load(open('/tmp/p.json'));json.dump({k:d[k] for k in ['version','portalName','shortName','mark','tagline','description','guardrail','themeColor','backgroundColor','assistantName'] if k in d},open('$REPO/app/$BRAND_EXCEPTION','w'),indent=2)"; }
grep -q '"version"' "$REPO/app/$BRAND_EXCEPTION" || { echo "REFUSED: brand.json lacks version field"; exit 1; }
grep -q '"version"' "$REPO/config/portal.json" || { echo "REFUSED: config/portal.json lacks version field"; exit 1; }
echo "brand configs present with version fields"

echo "== 5. Deploy: keep previous, swap current, write version.json =="
[ -d "$DEPLOY/current" ] && { rm -rf "$DEPLOY/previous-rollback"; cp -r "$DEPLOY/current" "$DEPLOY/previous-rollback"; }
echo "staged OK for release $RELEASE base $BASE"
echo "Next (operator): rebuild/re-mirror deploy/current, curl 200 on /today /strategy, confirm tunnel 302, then commit+tag."
