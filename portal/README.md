# Focusa Operators Portal

Private, business-neutral, **object-oriented product source**. Version **0.2.0-dev.1** reconciles the deployed portal capabilities into one portable source baseline for upstream/Wirebot comparison. This is source delivery, not a customer installation or a claim of completed business outcomes.

## Included

- Full generic portal screens: office, Business/portfolio/Leverage/Workforce/Decisions/Hindsight, Foresight, records and record details, reports, calendar, guide, Settings, search, conversation utilities, technical Team/history/reference and assigned computers.
- Real ES service classes with instance-owned state and injected data, policy, authorization and execution owners. `index.mjs` exports the product objects; `PortalApplication` owns the selected `core` or `full` runtime lifecycle.
- Workforce assignment, capacity/admission, source preparation, native parent/child discovery, workspace/results/targets, diagnostics, exact steering/cancellation and original-effect reconciliation.
- Durable conversations/cross-channel records, no-replay recovery, retained Team correspondence, scoped references, source-qualified business records and historical report integrity.
- Shared authenticated typed API/CLI/browser/WebMCP controls, business-wide settings and guide editing, board order, calendar/meeting controls, notifications, native predictions/learning/evidence, live updates and safe PWA source updates.
- Explicit provider/native-owner adapters and a file-level deployed-module mapping, source provenance, offline isolation tests, pinned frontend dependencies and retained notices/licenses.

## Start with the contracts

- [Object model](docs/object-model.md)
- [Deployed feature matrix](docs/deployed-feature-matrix.md) and [110-module source coverage](docs/deployed-source-coverage.json)
- [Wirebot pull / upstream diff guide](docs/wirebot-upstream-diff.md)
- [Development and return deployment](docs/development-to-existing-server.md), [expanded source audit](docs/live-source-audit-20261213.md)
- [Workforce installation adapters](docs/workforce-installation-adapters.md)
- [API](docs/public-api.md), [adapter contracts](docs/adapter-contracts.md), [source boundary](docs/source-boundary.md), [changelog](CHANGELOG.md)

## Source verification

Node 24 or later is required. No global native runtime or customer account is required for offline tests/builds.

The optional [historical report publisher](docs/sent-report-publication.md) uses
Python 3.10+ and its standard library; `python3` is also required for its offline
regressions in the full test suite. No provider login or Python package install
is part of those tests.

```sh
npm ci --prefix app --ignore-scripts
npm test
npm run test:ui
npm run check
npm run build
npm run test:parity
```

The ordinary UI build does not invoke the installation/export builder, package a distribution ZIP or deploy a site. Functional fixtures are synthetic and use disposable state and loopback servers, never customer databases or accounts.

## Portability and honest boundaries

The shared product has **no default customer, account, source root, actor grant, credential or production endpoint**. Constructors receive approved installation bindings. A clean instance is empty/disconnected until its own authorized source owners are connected. It never inherits a previous installation's records or approvals.

Pure value helpers, schemas and arithmetic remain functions; service state and lifecycle belong to objects. Compatibility factory exports do not create an alternate store. Existing native owners retain authority, evidence and execution; this product does not create a competing scheduler, worker registry or permission model.

A visible worker, approved source/role, accepted start or completed model turn does not prove a business outcome. Native execution/attachment, generalized workforce compiler, sealed evidence delivery, source enrollment and real-device installation acceptance remain explicit source/installation gates. Native browser WebMCP availability is observed separately from the reusable adapter.

Customer configuration, secrets, private conversations, documents/reports, generated knowledge contents, actual grants/attachments/jobs, infrastructure state and databases are intentionally excluded. Never copy them into this repository to reproduce a UI. The published source can be reviewed, built and compared without initiating deployment or account enrollment.
