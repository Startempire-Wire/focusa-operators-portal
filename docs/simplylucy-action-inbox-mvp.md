# SimplyLucy Action Inbox MVP

## Purpose

Build a fast, useful Lucy-facing assistant surface before the full OpenClaw + Focusa + VPS assistant stack is complete.

The MVP is an **Action Inbox**: a review-and-control queue where SimplyLucy can place suggested replies, follow-ups, approvals, and operational actions for Lucy to inspect before anything consequential happens.

This document is the current coordination path for parallel agents. Agents working on OpenClaw, Focusa, Gog, OpenMessage, or the VPS assistant surface should align with this MVP unless the Engineer changes direction.

## Product shape

Recommended eventual routes:

```text
assistant.simplylucy.app
  /today       morning dashboard
  /assistant   chat / command interface
  /actions     Action Inbox and approval queue
  /messages    message triage, backed by private connectors
  /people      contact/context view
  /activity    audit and evidence timeline
```

The first visible slice should be `/actions` or a local prototype equivalent.

The Engineer has now approved a public authenticated preview path. See `docs/public-assistant-ui-deployment.md` and `docs/assistant-auth-architecture.md` before changing DNS, nginx, the VPS assistant partition, auth, or public exposure.

## Critical path and slices

### Slice 1 — static/manual Action Inbox

Goal: fastest visible progress with no external side effects.

Deployment target for the first public preview: `https://assistant.simplylucy.app/` behind Cloudflare Access authentication. Nginx Basic Auth may be used only as a temporary fallback or secondary guard.

- Use manual or fake seed data.
- Show pending actions, suggested replies, follow-ups, and approvals.
- Include action states: `new`, `needs_review`, `approved`, `rejected`, `sent/manually_done`.
- Include buttons or affordances: Approve, Edit, Reject, Ask why, Show source.
- No live messaging, no real message/account credentials, no public send actions.
- If public, it must be behind Cloudflare Access or an equivalently reviewed server-side auth gate and contain only static/manual/demo content.

### Slice 2 — OpenMessage demo-mode evaluation

Goal: validate whether OpenMessage fits as a private messaging connector without touching real messages.

OpenMessage candidate repo:

```text
https://github.com/MaxGhenis/openmessage
```

Observed with UIAI Engine browser on 2026-09-04:

- Local-first messaging workspace for Google Messages/SMS/RCS, WhatsApp, and Signal.
- Local web UI defaults to `http://127.0.0.1:7007`.
- Supports demo mode with fake conversations and no live sync.
- Supports MCP over stdio, Streamable HTTP, or SSE when explicitly enabled.
- Provides local SQLite storage.
- Relevant tools include `get_messages`, `search_messages`, `list_conversations`, `list_contacts`, `resolve_contact_routes`, `draft_message`, `send_message`, `send_to_conversation`, `send_media_to_conversation`, `react_to_message`, and `get_status`.

Evaluation must start with:

```bash
./openmessage demo
# or
./openmessage serve --demo
```

Do not pair real Google Messages, WhatsApp, or Signal accounts until a separate task is approved.

### Slice 3 — read/search connector

Goal: let SimplyLucy read and search message metadata/content through a connector in a controlled local environment.

- Allowed: list conversations, search messages, resolve routes, summarize thread context.
- Not allowed: send, react, forward, import real history, or expose connector publicly.
- Keep connector bound to localhost/private network unless a reviewed service spec says otherwise.

### Slice 4 — draft-only workflow

Goal: assistant prepares replies but Lucy remains in control.

- Assistant may draft a message into the Action Inbox.
- Assistant may recommend channel/route.
- Lucy must approve before send.
- Prefer OpenMessage `draft_message` or equivalent draft handoff where possible.

### Slice 5 — controlled send

Goal: only after approval and audit policy are working.

- Explicit per-message approval required.
- Record who approved, what changed, destination route, timestamp, and source context.
- High-risk contacts or business/client messages may require stronger confirmation.
- Provide rollback/recovery where possible; if impossible, make irreversibility clear.

## Architecture direction

Do not make OpenMessage the public UI. Treat it as a private connector.

Do not build app-native auth into the static MVP just to have auth. Use Cloudflare Access as the perimeter now, but structure action/status/approval data so a future better-auth-backed app can adopt it without changing the product model.

```text
OpenMessage
  private local/backend connector for SMS/RCS, WhatsApp, Signal

OpenClaw / SimplyLucy assistant
  reasoning, routing, workflow, channel orchestration

Action Inbox
  Lucy-facing approval and control layer

OpenClaw channels / WebChat / Google Chat / SMS / WhatsApp
  user-facing notification and command surfaces
```

## Safety policy for messaging

Default policy for early MVP:

- Read/search/summarize: allowed in scoped, approved contexts.
- Draft: allowed.
- Send/react/forward/delete/import real history: blocked unless the task explicitly authorizes it.
- Public exposure of messaging connector: blocked.
- Secrets, sessions, QR pairing state, cookies, message databases, exports, and logs with message content: never commit.

## Parallel-agent coordination

Current Beads created for this path:

- `simplylucy-zg1` — Specify SimplyLucy Action Inbox MVP.
- `simplylucy-r6t` — Evaluate OpenMessage demo-mode messaging connector.
- `simplylucy-y93` — Prototype Action Inbox with manual seed data.

Agents should claim one Beads issue before implementation and avoid overlapping writes. If another agent is working on OpenClaw/Focusa setup, they should not block these MVP slices unless they need the same credentials, host ports, or files.

## Dependencies and blockers

This MVP can proceed asynchronously from the heavier platform work.

Independent now:

- Action Inbox spec and prototype.
- Manual/demo data UX.
- OpenMessage demo-mode evaluation.
- Approval policy design.

Requires Engineer/auth intervention later:

- Tailscale SSH browser identity confirmation if inspecting VPS live services.
- Bitwarden/rbw registration or unlock on VPS.
- Focusa entitlement activation.
- Real Google Messages/WhatsApp/Signal pairing.
- Any real message send test.

## Verification

Use UIAI Engine browser for browser/UI verification where available. Record evidence summaries in docs or Beads, but do not commit sensitive captures, message content, cookies, pairing data, or generated private evidence artifacts.
