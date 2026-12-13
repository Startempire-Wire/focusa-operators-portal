# Focusa Operators Portal — default baseline, December 12, 2026

**Start new installations from [the integrated product](../portal/) with [our deployment tools](../ops/).** Do not use the old root app, a client checkout or a running installation as a template. Business names, sign-in permissions, calendar and workforce sources, records and saved preferences belong to each installation.

## Current menus and portable setup

The snapshot below is historical. Our first integration added a fourth Office tab, moved the toolbar and replaced underlined tabs with button grids. The link tests passed but missed those visual changes. Comparing the archived reference and the deployed interface at matching widths exposed the difference. The parent now keeps **Overview / Business / Foresight**, the original toolbar arrangement, underlined section tabs and the **More** sheet. Complete labels move together on narrow screens. Workflow access stays available through **Business → Workforce**, the verified routines card and **Settings → Connections**.

The [installation guide](../ops/README.md#portable-installation-connections) covers the shared Tailscale reader and independent records and report bindings. A private device list is not product source. An assigned computer may be visible even if a business data source is not enrolled. The scoped API, command-line tool and browser controls do not authorize other accounts.

The authenticated preview used isolated data, not a production session. Six screen widths covered the menus and routing to workflow and computer views. The test browser offered the portal's typed bridge, not native WebMCP registration. Neither a rendered preview nor a service health check establishes exact visual parity with another deployment or a signed-in production review.

## What was recovered

Wirebot reread the dedicated Operators Portal repository through the approved read-only connection. The earlier [536-file snapshot](https://github.com/Startempire-Wire/focusa-operators-portal/tree/c0760eb615d4c1f71bb9ca36c989bd194e67bd0d/portal) matched the original eaa6e0f release. It did not include the subsequent interface correction. The server's local main branch and its default checkout were both older than its remote-tracking main. The clean worktree at the corrected revision matched that remote-tracking ref, including all 550 tracked files. No unstaged, staged or extra untracked source was present there. The ignored paths were dependency, build, framework and generated software credit outputs.

- [Exact 550-file recovery copy](https://github.com/Startempire-Wire/focusa-operators-portal/tree/84afcf23462076fcff12aa80910d5afab9f41722/portal): source commit `78c879aea15bfff0448ccc28fada59c47ef4d1db`; source tree and parent recovery subtree both `7f8427632a121041874249c3936c17a110aff0f1`. This is a comparison point, not a deployment target.
- [What changed since the first copy](https://github.com/Startempire-Wire/focusa-operators-portal/compare/c0760eb615d4c1f71bb9ca36c989bd194e67bd0d...84afcf23462076fcff12aa80910d5afab9f41722): in the portal subtree, **14 new and 24 changed**. This restores the responsive stylesheet, mobile More menu, separate Business / Your screen / Connections settings, compact overview, typography, 11 local color-font files and the matching setup templates.
- [Parent before recovery](https://github.com/Startempire-Wire/focusa-operators-portal/tree/7356a9b861cf7e08dd3ba31df74a96708d8d9076/portal) versus the new recovery copy: **506 identical, 14 new, 30 different, none deleted**. A blind replacement would discard parent changes.

## How the 550 files fit together

| Result | Files | Decision |
| --- | ---: | --- |
| Already equal | 506 | Leave unchanged. |
| Corrected source | 35 | Add 14 files and use 21 updated files as supplied. |
| Parent improvements | 6 | Keep the portfolio, branded requests, both team-history views, core activity reader and setup defaults. |
| Combined changes | 3 | Keep the Bots & workflows shortcut in both corrected Today templates. Update the corresponding provenance inventory. |

The resulting portal tree is `5a2e38ec204c21e27d145f6f730df3747a7dd1a0`. The [application](../portal/app/src/routes/today/+page.svelte) and [installer](../portal/packages/agent-setup/frontend/routes/today/+page.svelte) use the same Today source. In the parent service, the older Settings → Team bookmark now redirects after authentication to the existing Team view. On the reference installation those two HTML files matched byte for byte. The 11 source fonts also matched the served reference files. Its installation guide and private data were not used as defaults.

## Checks and limits

Two clean Node 24 dependency installs used the unchanged lockfile with installation scripts disabled. Run the Svelte check before component tests: it generates the required framework types. The original out-of-order attempt failed on missing generated configuration; after generation both recovery and integrated component suites passed. The source suite passed 487 checks, including the seven focused parity checks; 13 UI component checks and four service tests also passed. Two independent builds agreed on 179 served files after reconciling the generated build version, framework identifier and derived asset names. They were not byte-identical builds.

The [service tests](../ops/integration.test.mjs) use two isolated offices and signed test identities. They verify the 25 route patterns, served menu script and stylesheet, settings sections, all 11 fonts, protected old Team links, calendar permissions, activity isolation and collector entry points. This checks the service and artifacts, not the appearance or behavior of every screen in a signed-in browser. No installation access, customer deployment, worker dispatch or external account action follows from this baseline.

## Reproduce a clean source check

From a clean parent checkout on Node 24, use a temporary index to give the portable package its own top-level paths. This leaves the parent index unchanged. Use the registered UIAI browser route for graphical checks.

```sh
set -eu
test -z "$(git status --porcelain -- portal ops)"
npm --prefix portal/app ci --ignore-scripts --no-audit --no-fund
(
  tmp=$(mktemp -d)
  trap 'rm -f "$tmp/index"; rmdir "$tmp"' EXIT
  export GIT_DIR="$(git rev-parse --absolute-git-dir)" GIT_WORK_TREE="$PWD/portal" GIT_INDEX_FILE="$tmp/index"
  cd portal
  git read-tree HEAD:portal
  git diff --exit-code --stat
  npm run check
  npm test
  npm run build
  npm run test:ui
)
node --test ops/integration.test.mjs
```
