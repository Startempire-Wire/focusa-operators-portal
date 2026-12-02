#!/bin/bash
# Build a client upgrade pack from a verified static dir. Workbench-side only.
# No network, no client contact: reads local source, writes local pack dir.
#
# Usage: scripts/build-upgrade-pack.sh <static-dir> <pack-version> <base> [out-root]
# Example: scripts/build-upgrade-pack.sh /data/wirebot/deploy/focusa-operators-portal/portable v1.3.0 1f9c67e
set -euo pipefail
SRC="${1:?static dir required}"; PACK="${2:?pack version required}"; BASE="${3:?base required}"
OUTROOT="${4:-/data/wirebot/deploy/focusa-operators-portal/packs}"
PACKDIR="$OUTROOT/portal-$PACK"
[ -d "$SRC" ] || { echo "REFUSED: no static dir $SRC"; exit 1; }
STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "== assemble pack =="
rm -rf "$PACKDIR"; mkdir -p "$PACKDIR/static"
cp -r "$SRC"/. "$PACKDIR/static/"
rm -f "$PACKDIR/static/version.json"  # pack metadata is written fresh below

write_version() { # $1 = aggregate, $2 = file count
  cat > "$PACKDIR/version.json" <<EOF
{"aggregate_sha256": "$1", "base": "$BASE", "built_at": "$STAMP", "files": $2, "name": "focusa-operators-portal", "pack": "portal-$PACK"}
EOF
  cp "$PACKDIR/version.json" "$PACKDIR/static/version.json"
}

echo "== version.json + checksums (two-pass so version.json is covered) =="
write_version "pending" 0
(cd "$PACKDIR/static" && find . -type f | sort | xargs sha256sum > "$PACKDIR/SHA256SUMS")
write_version "$(awk '{print $1}' "$PACKDIR/SHA256SUMS" | sort | sha256sum | awk '{print $1}')" "$(wc -l < "$PACKDIR/SHA256SUMS")"
(cd "$PACKDIR/static" && find . -type f | sort | xargs sha256sum > "$PACKDIR/SHA256SUMS")
AGG="$(awk '{print $1}' "$PACKDIR/SHA256SUMS" | sort | sha256sum | awk '{print $1}')"
COUNT="$(wc -l < "$PACKDIR/SHA256SUMS")"

echo "== migration notes =="
cat > "$PACKDIR/MIGRATION.md" <<EOF
# Upgrade to portal-$PACK (base $BASE)

- Additive-only pack: apply over any older portal pack without renames.
- Copy forward your brand config (portalName, theme, assistant name) before swapping.
- Verify after apply: /today 200, /strategy 200, manifest + version.json match.
- Roll back to your previous build on any failure; report pack version + check.
- This pack contains code + generic assets only. No secrets, tokens, Access
  lists, customer data, logs, or state are included or migrated.
EOF

echo "== verify pack =="
(cd "$PACKDIR/static" && sha256sum -c "$PACKDIR/SHA256SUMS" > /dev/null) && echo "pack portal-$PACK OK: $COUNT files, aggregate $AGG"
grep -q "\"aggregate_sha256\": \"$AGG\"" "$PACKDIR/static/version.json" && echo "served version.json matches aggregate"
echo "PACKDIR=$PACKDIR"
