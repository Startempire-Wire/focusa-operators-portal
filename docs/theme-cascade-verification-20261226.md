# Theme cascade verification — 2026-12-26

**Scope:** `fix/theme-cascade-unified-palette` — single light/dark palette authority.
**Method:** isolated synthetic QA offices (no installation data) on the build host:
`ops/qa-preview.mjs` (loopback preview of the built source), the UIAI Engine
browser for pixel captures, the engine's licensed vision critique (Kimi
`kimi-latest`, one independent judgment per screenshot), and
`ops/theme-cascade-audit.mjs` (headless Chromium; every visible styled element
is compared between light and dark at five widths).

## Palette authority (regression suite)

`portal/tests/theme-palette.test.mjs` now enforces:
- exactly one light and one dark palette block, only in `appearance.css`;
- complete semantic token parity between light and dark;
- no palette-token redefinition anywhere else;
- no theme-breaking hardcoded background/text/border colors in components
  (documented allowlist: third-party file-type badges, the printable guide
  document);
- theme-color metadata values match the palette background.

## Algorithmic cascade audit (before → after)

Audit = visible styled elements whose computed background and text color are
identical in light and dark (i.e. the element ignores the theme switch).

| Build | routes × widths | elements sampled | theme-unresponsive |
|---|---|---|---|
| before (main) | 25 | ~1,900 | 4 combos × 1 element (the guide-document green table header, intentional) |
| after (fix) | 25 | ~1,900 | same 4 combos × the same guide header; **0 accidental** |

The single theme-invariant element (`th` "What is shown", background `#294f45`) is
the self-contained printable guide document's header, which intentionally keeps
its own palette in both themes. The before build's real defect class was not
unresponsive elements but a third, green-tinted palette that silently replaced
the standard one below 1024px; the after build uses one palette at every width.

## Independent vision-model judgments (UIAI Engine, licensed)

Each screenshot judged on seven dimensions (scores below; scale 1–7).
Judges received only the screenshot plus the synthetic page URL.

**Before (main), dark:**

| page @width | layout | color | cohesion | top theme finding |
|---|---|---|---|---|
| today @1024 | 4.5 | 4.0 | 3.5 | darkness "reads like battery-saver mode" |
| today @768 | 4.2 | 4.0 | 3.8 | **"dark-green/monochrome scheme"; "desaturated green on dark green" — the width-scoped green palette era** |

**After (fix), dark:**

| page @width | layout | color | cohesion | notes |
|---|---|---|---|---|
| today @1024 | 4.8 | 4.2 | 3.1 | consistent standard palette; no mixed-theme findings |
| today light @1024 | 5.4 | 5.1 | 2.7 | same |
| today @390 | 5.0 | 4.5 | 4.8 | mobile palette identical to desktop |
| settings @1024 | 4.2 | 4.0 | 2.8 | no mixed-theme findings |
| workforce @1024 | 4.0 | 4.5 | 3.0 | no mixed-theme findings |
| calendar @768 | 4.2 | 5.8 | 3.0 | the old green-zone width now matches desktop |

No after-judgment reported mixed themes, half-switched surfaces, or
inconsistent palettes. Remaining findings are the pre-existing product-polish
backlog (empty states, icon family, accent deployment rhythm, muted-text
contrast), tracked separately.

## Cache-busting note

Every asset is served `Cache-Control: private, no-store`; the service worker
cache name embeds the build version and old caches are pruned on activation;
`pwa-version` endpoints are no-store. Stale-CSS mixing is structurally
prevented; update correctness relies on the version bump, which the updater
already ties to each staged release.

## Boundary

Synthetic Example Office fixture data only; no installation records,
credentials, or customer data were involved. Vision judgments are stored as
QA artifacts on the build host, not in Git.
