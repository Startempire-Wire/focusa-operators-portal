# Neutral frontend transfer: source parity

This is a source-development increment against product commit
`745e87937bc793238c100476f213e24e1b7c679e` (version `0.1.0-dev.2`).
It does not change the immutable release tag or prove a customer installation.

## Corrected behavior

- The package-owned neutral layout now matches the real generic product layout:
  configurable title/logo first, secondary utilities, neutral guide and honest
  disconnected conversation/search, and reactive tools restricted to the existing
  authorized computer view. Appearance never grants source access.
- The exact reviewed-source list includes the title bar, authenticated browser
  bridge, guide-block module/types, and payload-limit module/types. Shared modules
  are still enumerated, not copied wholesale. The bridge has no separate type
  declaration in the reviewed commit; a future tracked declaration has an explicit
  optional admission rather than a fabricated required file.
- Generated placeholder document titles respect `portalName`, falling back to
  `assistantName`. The text describes the view's limits and assigns connection
  work to the operating partner without asking the owner to repair it or saying
  an unaccepted job is running.

## Guard used by the existing builder

`packages/agent-setup/frontend-source-selection.mjs` is a pure source-selection,
import/asset-closure and placeholder-rendering module. It performs no I/O,
provisioning, source reads, exports or business effects itself. The existing
builder invokes it on the requested Git tree, then on the selected in-memory
source plus explicitly generated neutral routes/profile/guide. Its source is
included in the builder fingerprint, so a changed selector cannot silently reuse
an older artifact.

The selector keeps explicit source prefixes, exact shared files and exact
fonts/icons/scripts/license notices. It refuses missing required files,
noncanonical/traversal paths, tracked links/submodules, duplicate paths, foreign
state/secret file locations and unreviewed generated overlays. Local literal
imports must resolve inside that selected set (including TypeScript `.js` import
resolution); framework aliases and declared packages are distinguished from
foreign aliases, server/native/customer imports and external module URLs.
Computed imports are not accepted by this reviewed static contract.

This is a conservative literal-source guard, not a complete JavaScript parser,
security audit, module execution or proof that every dynamic browser request will
succeed. Explicit file assets and their presence are checked; installation-bound
URLs and generated software-license output still need their actual later checks.
No server settings, actor IDs, provider bindings, account records, conversations,
credentials or legacy chat adapters are included in the neutral source set.

## Verification performed here

Run only these offline checks for this increment:

```sh
node --test tests/frontend-source-selection.test.mjs tests/standalone-source.test.mjs
node --check packages/agent-setup/frontend-source-selection.mjs
node --check packages/agent-setup/frontend-build.mjs
```

The focused tests read the actual tracked Git source and the reviewed neutral
route templates into memory. They verify source closure, required fonts/assets,
byte-identical generic layout, deterministic selection, safe title rendering and
negative cases for missing modules, traversal, foreign state, links/submodules,
foreign overlays/imports and unreviewed computed imports. They do not invoke the
setup CLI, frontend exporter, frontend compiler, pack/ZIP command or deployment.

No clean client artifact was built or served for this change. Later authorized
export, type/build validation, two independent installation rehearsals, protected
serving, actual browser QA and account/source enrollment remain separate evidence
requirements. Existing earlier artifact receipts do not prove this new source was
packaged or deployed.
