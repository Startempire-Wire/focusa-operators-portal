# Expanded source audit — December 13, 2026

**The earlier “everything” assurance was too broad.** A 110-module mapping and
passing tests did not prove complete frontend, hosting or deployed-byte parity.
This audit expands the inspected universe and records the remaining limits.

## What was actually checked

- GitHub main was read back at `78c879aea15bfff0448ccc28fada59c47ef4d1db`
  before this correction. Publication of this correction is verified separately.
- A fresh AST traversal of the live backend's on-disk entrypoint found **110
  literal-import modules**, matching the prior hashes, with **zero unresolved
  imports**. Three dynamic sites call the external native Gateway SDK; that
  runtime is a separate dependency owner, not portal source to copy.
- **17 additional runtime/helper/hosting files** were inventoried beyond that
  closure. Tests and private publishing/admin wrappers are explicitly separated
  from reusable application behavior.
- The entire retained frontend/static source tree was inspected: **230 files**,
  including **159 files** reached from all retained route roots, with **zero
  unresolved imports**. This is retained-source accounting, not a claim that one
  clean revision built every historical live overlay.
- **74 uncommitted source paths** across the original product and retained
  installation checkouts were inspected and mapped to portable implementations
  or their functional replacements. The old dirty checkouts are preserved;
  mapped does **not** mean clean, byte-identical, or loaded in production.

The [file ledger](live-source-audit-20261213.json) records observed source hashes,
product implementation paths/hashes, exclusions and limits. It contains source
provenance, not customer records or actual configuration. After the correction
is committed, `npm run verify:repository` refuses dirty/untracked source and
checks its implementation hashes directly against committed Git blobs.

## Corrections

| Finding | Reusable correction |
| --- | --- |
| Hosting implementation excluded along with private bindings | `deployment/access-edge.mjs`: injectable Access trust/principals, signature validation, technical/Team fences, scoped headers, allowed writes, SSE and manifest routing. No installed identities, grants, trust/origin configuration or credential defaults. |
| Narrow Network SDK helper omitted and screen approximated with general health metadata | Retained `portal-system-controls.mjs`/types/tests and the actual capability → actor-scoped SDK read chain. Both runtime modes expose the capability route. |
| Full runtime could not receive the core's network/prediction/routine readers | Explicit constructor/forwarding seams; full-runtime integration verifies the injected reader, not an ambient host probe. |
| Office transition logic omitted with an installation-specific classifier | `OfficeTransitionAdapter` retains baseline/freshness/transition detection with mandatory injected relevance. No customer source scope, producer or wording rules. |
| Adapter docs still said included conversation/report code was absent | Corrected contracts and [development/return-deployment guide](development-to-existing-server.md). |

The notification HTTP handler was already correctly wired. Its actual full-runtime
preferences/readback/original-intent integration was verified, not “repaired.”

## Deliberate exclusions and limits

Customer records, reports, messages, generated private reference bodies, brand
artwork, accounts, source roots, role/principal grants, credentials, installation
paths, existing databases and bespoke classifiers remain excluded. Inactive
predecessor mocks/demos and superseded source are not copied as product features.

This does **not** certify byte-reconstruction of every historical overlay, every
refactor's behavior against every native/provider owner, or current provider-side
edge bytes. Those edge bytes were not fetched; the extraction uses reviewed
retained installation source. It is not a certified drop-in replacement for the
existing private startup/header/database composition.

Formal primary-UIAI and Engineer acceptance remain open. Verification uses
synthetic disconnected fixtures, not customer databases/accounts. No live
service, original source checkout, release pointer, access policy, schedule or
credential was changed. Deployment needs protected installation bindings,
reviewed migration and separate release acceptance.

## Follow-up: report-publication facilitator

The source-only completion review found that generic already-sent-report
publication had been excluded along with its private wrapper. It is now retained
as `SentReportPublisher`, with explicit source proof, account/audience/title/time
policy and protected storage. No provider command or customer defaults were
transferred. See [publication contract](sent-report-publication.md).
