# SimplyLucy PWA + OpenClaw Roadmap

## Purpose

Create the base implementation path for SimplyLucy as a durable **SvelteKit PWA / hybrid-ready assistant hub** backed by OpenClaw adapters, voice, transcription, audit logging, Action Inbox approvals, and transparent agent work history.

This is the coordinating roadmap for implementation. It pulls together the current specs so agents can build in slices without rebuilding the architecture later.

## Core decision

Build SimplyLucy as a product shell, not as a raw OpenClaw dashboard.

```text
SvelteKit PWA
  public/private UI, installable from browser, hybrid-ready later

OpenClaw Gateway
  runtime, sessions, tools, Talk/voice, channels, providers, automation

Action Inbox
  control point for approvals, drafts, customer requests, and agent proposals

Audit/activity ledger
  transparent record of what was requested, understood, proposed, approved, done, verified, or blocked
```

## Primary domains

```text
assistant.simplylucy.app
  Private Lucy/Engineer/operator UI
  Cloudflare Access required
  Today, Strategy, Action Inbox, Talk, Work, Activity, Settings

hello.simplylucy.app
  Future public customer interaction surface
  Public, rate-limited, tightly scoped
  No private records or internal agent controls
```

Preserve the existing `agiltax.com` site until a separate redesign/migration is reviewed and approved.

## Product pillars

### 1. Voice-first interaction

Voice is central, but it must feed the same durable control loop as text:

```text
voice input
  -> transcript
  -> interpreted intent
  -> proposed action/work item
  -> Action Inbox approval/review
  -> execution only if permitted
  -> audit event and evidence reference
```

OpenClaw Talk/audio adapters are the preferred long-term voice orchestration path. Avoid hard-wiring the PWA directly to a single voice vendor.

### 2. Chief of Staff strategy and knowledge

The app must show the governing strategy, not just individual tasks:

- North star and strategic pillars;
- Now / Next / Later;
- portfolio priorities and unresolved decisions;
- curated official operating documents;
- document status, freshness, owner, and source revision;
- related Beads issues and work.

Use a private allowlisted Markdown/knowledge viewer at `/strategy`. Never expose arbitrary repository files or protected evidence. See `docs/chief-of-staff-operating-strategy.md` and `docs/strategy-markdown-viewer.md`.

### 3. Action Inbox

The Action Inbox is the operating center:

- customer requests needing human review;
- drafted replies;
- follow-ups;
- approvals;
- blocked/high-risk actions;
- agent proposals;
- voice-command interpretations.

### 4. Transparent business-partner history

The app must show what SimplyLucy and agents are accomplishing:

- active work sessions;
- recent accomplishments;
- blockers;
- evidence summaries;
- changed systems/files;
- verification status;
- next recommended action.

### 5. Global customer access

Customers should eventually be able to interact with SimplyLucy 24/7 from anywhere. That is a separate public surface from the private Lucy/Engineer UI.

### 6. Durable auth model

Use layered auth:

```text
Cloudflare Access now
  fast private perimeter for assistant.simplylucy.app

App-native auth later, likely better-auth
  roles, sessions, approvals, audit identity, customer portal identity
```

Do not build app auth into the static MVP just to have auth. Do not design data models that assume Cloudflare Access is the only identity layer forever.

## SvelteKit PWA implementation shape

Suggested app structure:

```text
app/
  src/lib/openclaw/gatewayClient.ts
  src/lib/openclaw/chatAdapter.ts
  src/lib/openclaw/talkAdapter.ts
  src/lib/openclaw/pushAdapter.ts
  src/lib/actions/actionTypes.ts
  src/lib/actions/actionStore.ts
  src/lib/audit/auditTypes.ts
  src/lib/audit/auditStore.ts
  src/lib/work/workTypes.ts
  src/lib/voice/voiceTypes.ts
  src/routes/+layout.svelte
  src/routes/today/+page.svelte
  src/routes/strategy/+page.svelte
  src/routes/talk/+page.svelte
  src/routes/actions/+page.svelte
  src/routes/work/+page.svelte
  src/routes/activity/+page.svelte
  src/routes/settings/+page.svelte
  static/manifest.webmanifest
```

The first deployment can be static-generated or server-rendered, but it should retain this route/data model shape.

## Data model seeds

Start with TypeScript types and mock stores. Later replace storage behind the same interface.

Core objects:

```text
User
ActionItem
Approval
AuditEvent
WorkSession
VoiceTranscript
CustomerRequest
ProviderCall
```

No raw private messages, secrets, audio, OAuth tokens, pairing state, or sensitive evidence should be committed.

## MVP slices

### Slice 0 — documentation and task decomposition

Status: current slice.

- Align docs.
- Create Beads tasks.
- Identify blockers and independent work.

### Slice 1 — SvelteKit PWA skeleton

- Create SvelteKit app shell.
- Add routes: `/today`, `/talk`, `/actions`, `/work`, `/activity`, `/settings`.
- Add manifest/service-worker-ready structure.
- Use static mock data.
- No live backend.

### Slice 2 — private authenticated preview deployment

- Deploy to `assistant.simplylucy.app`.
- Protect with Cloudflare Access.
- Keep nginx/Basic Auth only as fallback/secondary guard if needed.
- Verify public access challenge and authenticated page load.

### Slice 3 — Chief of Staff strategy viewer

- Add a private `/strategy` route.
- Generate an allowlisted catalog from sanitized official Markdown at build time.
- Show the Chief-of-Staff strategy by default with status, freshness, table of contents, search, and related docs/issues.
- Never expose arbitrary paths, raw audit evidence, secrets, logs, or unapproved Markdown.

### Slice 4 — Action Inbox and audit UI

- Implement real UI states over mock data.
- Show transcript/source, risk, approval status, evidence summary, owner, due/urgency.
- Show immutable-looking activity timeline.
- No real send/mutation.

### Slice 5 — OpenClaw Gateway adapter spike

- Install/configure OpenClaw Gateway privately.
- Connect SvelteKit PWA to Gateway WebSocket in local/Tailscale/protected mode.
- Exercise `chat.history`, `chat.send`, `chat.message.get`, and event streaming.
- Do not expose raw Gateway publicly without reviewed trusted-proxy/auth config.

### Slice 6 — Talk/transcription adapter

- Use OpenClaw Talk where possible.
- Start with transcription-only or mock voice mode.
- Convert transcript into Action Inbox item.
- Add voice cost/budget controls before paid providers.

### Slice 7 — Web Push / attention notifications

- Add PWA installability and notification subscription path.
- Use generic private notifications only.
- Approval links open the authenticated private UI.

### Slice 8 — customer public surface

- Add `hello.simplylucy.app` later.
- Start with public intake only.
- Add chat/voice only after abuse controls, privacy boundaries, and escalation policy.

### Slice 9 — live connectors and controlled actions

- Gog, OpenMessage, channel send, Voice Call, and other integrations remain private/gated.
- Draft first.
- Require explicit approval before send/react/forward/file/pay/publish/change infrastructure.

## OpenClaw adapter priorities

1. WebChat/Gateway WebSocket for core communication.
2. Talk mode for voice, transcription, steering, and future realtime sessions.
3. TTS provider adapter and caching for spoken output.
4. Control UI PWA/Web Push pattern for installability and attention.
5. Voice Call plugin for future 24/7 phone access.
6. Channels and `agent-send` for routed communication after approval policy.
7. Subagents/automation/heartbeat for transparent work history.

## Current blockers

- Cloudflare DNS API token is still pending; Dashboard browser automation or manual Dashboard can be used for DNS/Access until a token exists.
- VPS Gog authorization is pending rbw/secret setup.
- Focusa entitlement/Pi integration is not complete.
- OpenMessage is not installed and must begin with demo mode only.
- Paid voice API usage must be costed before enabling.

## Beads decomposition

Epic:

- `simplylucy-i8s` — Build SimplyLucy SvelteKit PWA with OpenClaw adapters.

Immediate ready tasks:

- `simplylucy-fcz` — Scaffold SimplyLucy SvelteKit PWA shell.
- `simplylucy-gyr` — Define TypeScript domain models and mock stores.
- `simplylucy-gv3` — Configure Cloudflare Access for `assistant.simplylucy.app`.

Next implementation tasks:

- `simplylucy-4mp` — Implement Action Inbox and audit timeline UI. Depends on `fcz`, `gyr`.
- `simplylucy-ssm` — Implement Talk and transcript review UI. Depends on `fcz`, `gyr`.
- `simplylucy-7f6` — Implement Work and accomplishments dashboard. Depends on `fcz`, `gyr`.
- `simplylucy-n9z` — Deploy SvelteKit PWA preview to VPS assistant partition. Depends on `fcz`, `4mp`, `gv3`.
- `simplylucy-sud` — Spike OpenClaw Gateway WebSocket adapter. Depends on `fcz`.
- `simplylucy-o50` — Spike OpenClaw Talk transcription adapter. Depends on `sud`.
- `simplylucy-dgx` — Design and implement PWA notification foundation. Depends on `fcz`.
- `simplylucy-dy4` — Prototype public customer intake PWA surface. Depends on `lbt`.
- `simplylucy-1qv` — Implement curated Markdown strategy viewer. Depends on the canonical Chief-of-Staff strategy.
- `simplylucy-q7m` — Implement Chief-of-Staff daily planner and worker orchestration. Depends on the canonical strategy.

Related existing tasks:

- `simplylucy-847` — Deploy public authenticated Action Inbox prototype.
- `simplylucy-r6t` — Evaluate OpenMessage demo-mode messaging connector.
- `simplylucy-gvc` — Evaluate low-cost voice API and caching strategy.
- `simplylucy-p59` — Specify voice-first assistant interaction and audit architecture.
- `simplylucy-ht8` — Specify OpenClaw business-partner interface and transparent activity history.
- `simplylucy-ro8` — Evaluate OpenClaw adapters for Svelte PWA hybrid app.

Do not close any of these until the scoped work is completed and verified.

## Related specs

- `docs/chief-of-staff-operating-strategy.md`
- `docs/strategy-markdown-viewer.md`
- `docs/openclaw-adapter-evaluation-svelte-pwa.md`
- `docs/simplylucy-action-inbox-mvp.md`
- `docs/assistant-auth-architecture.md`
- `docs/public-assistant-ui-deployment.md`
- `docs/voice-first-assistant-architecture.md`
- `docs/openclaw-business-partner-interface.md`
- `docs/global-customer-interaction.md`
- `docs/vps-web-surfaces.md`
- `docs/infrastructure.md`

## Implementation rules

- Claim one Beads issue before changing files or systems.
- Prefer small slices that can be verified independently.
- Keep private/customer surfaces separate.
- Keep live connectors private until approved.
- Do not expose raw Gateway, OpenMessage, MCP, Gog, Focusa, shell, or private state publicly.
- Do not close actions until completed and verified.
