# Wirebot pull and upstream comparison

The product is **Focusa Operators Portal**. The default branch is the complete portable source baseline; an installation's displayed brand is configuration, never a fork of product identity.

## Pull the source

```sh
git clone git@github.com:agiltax-cloud/focusa-operators-portal.git
cd focusa-operators-portal
git fetch origin --tags
git switch main
git pull --ff-only
```

Use current `main` for the corrected interface source and pin its resolved commit for comparison. The immutable `v0.2.0-dev.1` tag is the original source-accounting baseline, not the later interface correction; see `docs/interface-parity-20261212.md`. Do not copy production state, generated customer knowledge catalogs, credentials or account configuration into either source checkout.

## Compare the actual upstream checkout

This repository deliberately does not guess which Wirebot checkout/branch you mean. Select the authorized upstream source revision explicitly, then run:

```sh
node scripts/compare-upstream.mjs --upstream /absolute/path/to/upstream --portal "$PWD" > portal-comparison.json
```

`SourceTreeComparator` compares `app/src`, `server`, and `shared`, producing path-level presence and SHA-256 differences. For an upstream with a different source layout, instantiate the class with explicit `[upstreamSubdirectory, portalSubdirectory]` mappings. It does not execute source, traverse symlinks, inspect installation directories, fetch a remote, or modify either checkout.

Follow the `implementation` paths and operation names in `docs/deployed-feature-matrix.md` and `docs/deployed-source-coverage.json`. Byte differences are not automatically regressions: the portal is a business-neutral continuation, with object-oriented domain services, newer native integrations and retained compatibility adapters.

## Review in this order

Also read the [expanded source audit](live-source-audit-20261213.md) for frontend,
hosting and dirty-source coverage, and the [return-deployment guide](development-to-existing-server.md)
for private composition/header/state boundaries. Clean source is not certified
as a drop-in replacement for an existing installation.

1. `index.mjs`, `server/portal-application.mjs`, `docs/object-model.md`: class/lifecycle and dependency boundaries.
2. `server/workforce-*`, `server/native-*`, `shared/workforce-*`: assignments, source preparation, native workers, admission, observability, exact controls and completion distinctions.
3. `server/chat-server.mjs`, `conversation-records.mjs`, `chat-recovery.mjs`, `pi-portal-consumer.mjs`: durable conversations, no-replay recovery, technical Team and cross-channel records.
4. `app/src/routes` and `app/src/lib`: every retained generic screen, not compiled customer overlays.
5. `shared/portal-agent-controls.mjs`, `portal-extended-controls.mjs`, `packages/agent-setup/portal-control.mjs`: one typed API/CLI/browser/WebMCP catalog; native WebMCP runtime support is separately observed.
6. `source-origin.json`: retained predecessor hashes and the new source reconciliation, not a claim of customer acceptance.

## Verify without touching a deployment

```sh
npm ci --prefix app --ignore-scripts
npm test
npm run test:ui
npm run check
npm run build
npm run test:parity
```

These commands operate on source and synthetic fixtures. The ordinary UI build is not the installation/export builder. No deployment script, final distribution archive, source credential enrollment, paid resource, service start, worker dispatch or production database migration is authorized by pulling or diffing this repository.

An unconfigured installation is intentionally empty/disconnected. Explicit adapters connect its own native owners; source code does not carry another customer's identity, assignments, grants, records or history. A completed worker turn remains distinct from an independently accepted business outcome.
