# SimplyLucy Assistant Auth Architecture

## Purpose

Choose an authentication path for `assistant.simplylucy.app` that is fast enough for the MVP but does not force a rebuild when the UI grows into a real SimplyLucy application.

This document refines the public authenticated Action Inbox path after reviewing the current local docs, infrastructure state, security rules, Google/Gog status, Cloudflare tooling limits, Tailscale access, OpenMessage candidate fit, and the unresolved Focusa/OpenClaw blockers.

## Decision

Use a layered auth design:

```text
Layer 1 now: Cloudflare Access / Cloudflare One gate
Layer 2 later: app-native auth, likely better-auth, when there is a real app backend
```

For the MVP public preview, prefer **Cloudflare Access OTP or identity-provider login** in front of the subdomain instead of building app auth first.

For the durable app, design the UI as if app-native identity will exist later:

- every action item has an owner, actor, status, risk level, and approval record;
- no code path assumes Cloudflare Access is the only identity source forever;
- backend mutation endpoints, when introduced, must have app authorization checks even if Cloudflare Access remains in front;
- approval records should be able to store a verified external identity from Cloudflare headers now and an internal user ID later.

## Why this avoids rebuilding

Cloudflare Access and better-auth solve different problems.

Cloudflare Access is the **perimeter**:

- protects a public hostname before the request reaches the VPS/app;
- is fast to deploy for a static prototype;
- avoids creating a user database or auth routes during the MVP;
- can restrict access to Lucy/the Engineer/approved agents;
- can remain useful long-term as a zero-trust outer gate.

better-auth or another app-native auth layer is the **application identity and authorization system**:

- persistent users and sessions;
- roles and delegation;
- approval identity;
- audit trails;
- API authorization;
- account management;
- future multi-user/business boundaries.

Therefore the long-term shape is not either/or:

```text
Cloudflare Access outside
  -> SimplyLucy app
      -> app-native auth/roles when backend actions exist
```

## Current MVP auth target

Preferred first public preview:

```text
https://assistant.simplylucy.app/
```

Access policy:

- Cloudflare Access application for `assistant.simplylucy.app`.
- Allow only approved email identities.
- Use OTP/email or an approved identity provider.
- Keep nginx Basic Auth only as a fallback or temporary secondary guard, not the final MVP preference.

Initial allowed content:

- static/manual Action Inbox prototype;
- sample data only;
- no live messaging;
- no OpenMessage service;
- no MCP endpoint;
- no Gog mutation endpoints;
- no Focusa entitlement/evidence surfaces;
- no agent shell/control endpoint.

## App design contract for future better-auth

When a real backend is introduced, use an auth-neutral data model so Cloudflare Access can hand off cleanly to better-auth.

Minimum future tables/concepts:

```text
User
  id
  email
  display_name
  source: cloudflare_access | better_auth | imported
  status: active | disabled

Role
  owner | lucy | engineer | assistant | agent | viewer

ActionItem
  id
  title
  business_context
  source_type
  source_ref
  risk_level
  status
  created_by
  assigned_to
  due_at

Approval
  id
  action_item_id
  actor_user_id
  actor_email
  decision: approved | rejected | edited | requested_changes
  decision_at
  evidence_ref
  immutable_summary
```

For the static prototype, these can be represented as JSON/mock data. Do not make UI text or API paths conflict with this future model.

## Identity header handoff

If Cloudflare Access is used in front of a future backend, the app may read verified identity headers only after validating they came through Cloudflare and only on trusted network paths.

Design intent:

```text
Cloudflare Access authenticates request
  -> forwards verified identity metadata
  -> app maps email to internal user
  -> app enforces its own role/action authorization
```

Do not trust arbitrary client-supplied identity headers on any public listener. If a backend is exposed directly, it must reject or ignore those headers unless the request path is known to be Cloudflare-protected.

## Migration path

### Phase 0 — static authenticated preview

- Cloudflare Access protects `assistant.simplylucy.app`.
- nginx serves static Action Inbox files from `/srv/simplylucy/assistant/public`.
- No app database.
- No live integrations.

### Phase 1 — static prototype with structured seed data

- Continue Cloudflare Access.
- Use checked-in sanitized sample JSON or static embedded data.
- Use status/risk/approval fields compatible with future app data model.
- Use buttons as non-mutating UI affordances or local-only demo state.

### Phase 2 — local/private backend

- Backend binds to localhost or Tailscale/private network first.
- Cloudflare Access remains in front if public preview continues.
- Better-auth decision is revisited before any real user/session database is introduced.
- No messaging send actions yet.

### Phase 3 — better-auth/app-native sessions

Introduce better-auth when at least one is true:

- multiple non-agent users need app roles;
- approvals must be stored immutably under a user identity;
- there are mutation APIs;
- Lucy/assistant delegation requires different permissions;
- audit history needs user/session correlation beyond Cloudflare logs.

### Phase 4 — live connectors and controlled actions

- OpenMessage remains private/local or behind Tailscale; never public raw.
- Gog/Google mutation endpoints require scoped workflows and app authorization.
- Send/react/forward/payment/filing/publishing actions require explicit approval policy.

## Rollback and revocation

Fast rollback:

1. Disable Cloudflare Access application or remove its policy.
2. Remove/disable `assistant.simplylucy.app` DNS record.
3. Disable nginx assistant site on VPS.
4. Rotate any temporary Basic Auth credential if used.

Revocation must be recorded in Beads/docs, but no secrets should be copied into the repo.

## Parallel-agent rules

- Do not replace Cloudflare Access with app-native auth during the MVP unless the Engineer explicitly approves the larger backend scope.
- Do not add better-auth as a dependency to the static prototype merely to prove it works.
- Do not expose OpenMessage, MCP, Focusa, Gog, or shell endpoints behind only Basic Auth.
- If implementing a backend, keep Cloudflare Access compatible and add app authorization rather than removing the perimeter.
- Leave related Beads open until each phase is actually complete and verified.
