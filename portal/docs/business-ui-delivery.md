# Portable Business UI delivery

The Business destination has five configurable sections: Portfolio, Leverage, Workforce, Decisions, and Hindsight. Customer names, account identity, source connections, workforce bindings and authority never belong in the component or presentation configuration.

## Current implementation

- `shared/portal-portfolio.mjs` validates headings, introduction, section labels/order/visibility, default section, Cards/List and original-date display. Old settings use defaults without erasing saved choices.
- The existing authenticated settings store saves an optional `portfolio` object with its existing revision, actor, original-request, reconciliation and restore controls. `settings.portfolio.patch` uses that same owner, not another settings database.
- `business.portfolio.read` reads the existing scoped business-record API. Its portfolio projection explicitly remains unavailable without verified membership/assignment bindings. Context labels never become an accepted business registry. Browser filtering operates only on the returned snapshot.
- API: existing `/api/chat/business` and `/api/chat/portal-settings`, never caller-selected account/source roots. CLI: the existing control entrypoint supports the named catalog operations. WebMCP: the same catalog/execution contract registers these operations when native browser support exists; absence of that browser capability remains explicit.
- The browser UI uses those typed controls and clears data on read/scope failure. Retained operator-only references stay excluded. Original dates, status and record details are not completion proof.

## Remaining acceptance — do not mark complete

Display configuration is not top-to-bottom functional configuration. The requirement also covers canonical business/source identity, workforce assignments/hierarchy/teams/handoffs, decision/authority/effect joins, verified outcome/lesson scope, and every permitted business action. Those require actual source-owning adapters and granular write/reconcile/restore operations under their existing authority. Never add fake toggles that pretend to connect them.

A configured agent denied a source read remains denied; catalog presence or a signed-in human read is not agent access proof. Browser bridge support is not native WebMCP support. Passing portable tests/builds is not installation or intended-user acceptance.

Future changes must keep customer runtime bindings separate, verify original provider requirements and current native owners, preserve the current release/runtime before activation, and verify the actual signed-in screen at phone/tablet/desktop widths. Stage source and update explicit provenance before the immutable frontend-source closure test; include each new browser import in the reviewed source selector and route template.
