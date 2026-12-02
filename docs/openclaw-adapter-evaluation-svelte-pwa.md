# OpenClaw Adapter Evaluation for Svelte PWA / Hybrid App

## Purpose

Evaluate OpenClaw adapters and surfaces relevant to a long-lived SimplyLucy app built as a **Svelte/SvelteKit PWA**, with a possible hybrid/native wrapper later.

The goal is not to fork OpenClaw's UI unnecessarily. The goal is to build SimplyLucy as a polished business-partner experience while using OpenClaw's Gateway, voice, channels, providers, sessions, tools, and notification architecture where they fit.

## Research basis

Reviewed sources:

- `https://openclaw.ai/integrations`
- OpenClaw repo docs cloned under ignored `repos/openclaw/`
- `docs/web/webchat.md`
- `docs/web/control-ui.md`
- `docs/web/notifications.md`
- `docs/nodes/talk.md`
- `docs/plugins/voice-call.md`
- `docs/tools/tts.md`
- Android companion docs and Wear OS behavior contract

## Preferred app stack

Preferred SimplyLucy surface:

```text
SvelteKit PWA
  + Cloudflare Access for private/admin preview
  + future better-auth/app-native roles when backend mutations exist
  + OpenClaw Gateway adapter for chat/session/voice/events
  + service worker and Web Push for approvals/attention
  + optional Capacitor/Tauri/native wrappers later if needed
```

The OpenClaw Control UI itself is documented as Vite + Lit and already ships a PWA manifest/service worker. For SimplyLucy, do **not** rewrite OpenClaw Control UI. Build a SvelteKit product shell that talks to OpenClaw through stable Gateway APIs/adapters and can deep-link to the full Control UI for advanced operator/admin tasks.

## Recommended architecture

```text
Customer/public PWA
  hello.simplylucy.app
  public intake/chat/voice with strict scope and abuse controls

Private business-partner PWA
  assistant.simplylucy.app
  Cloudflare Access
  SvelteKit Action Inbox / Today / Talk / Activity / Work views

OpenClaw Gateway
  private or Access-protected runtime
  WebSocket chat/session/talk APIs
  channels, plugins, providers, tools, sessions, automation

Connectors
  Gog/Google Workspace
  OpenMessage candidate for SMS/RCS/WhatsApp/Signal private messaging
  Cloudflare tooling
  future business systems
```

## Adapter evaluation

### 1. WebChat / Gateway WebSocket

OpenClaw WebChat uses the Gateway WebSocket and RPCs including:

- `chat.history`
- `chat.send`
- `chat.inject`
- `chat.message.get`

Fit for SimplyLucy: **Very high**.

Why:

- This is the cleanest path for a custom SvelteKit chat/command surface.
- History is gateway-owned and durable, not local file watching.
- `chat.send` uses idempotency and handles reconnect/queued delivery semantics.
- Display projection strips tool/control/internal noise before user-visible rendering.

Use for:

- `/talk` text command input;
- `/assistant` chat;
- feeding Action Inbox proposals;
- transparent work history tied to session records.

Caution:

- Do not expose raw Gateway shared secrets to the browser.
- Use Cloudflare Access/trusted proxy, Tailscale Serve, or an app backend/token broker as appropriate.
- Respect transcript persistence vs live delivery distinction.

### 2. Control UI PWA and Web Push

OpenClaw Control UI already ships:

- `manifest.webmanifest`;
- service worker;
- browser Web Push;
- approval/attention notifications;
- PWA install support;
- VAPID keys stored in Gateway SQLite state.

Fit for SimplyLucy: **High**.

Use for:

- model for SimplyLucy PWA installability;
- approval notifications;
- “agent finished”, “agent question”, “scheduled failure”, and human mention-style attention categories;
- private Action Inbox push notifications.

Recommendation:

- Reuse the architectural pattern, not necessarily the UI implementation.
- SvelteKit PWA should have its own manifest/service worker scope.
- If connecting one PWA to multiple Gateways later, respect OpenClaw's VAPID/scope warnings.

### 3. Talk mode / realtime voice

OpenClaw Talk mode supports multiple runtime shapes:

- native macOS/iOS/Android speech loop;
- browser Talk through `talk.client.create` or `talk.session.create`;
- OpenAI realtime/GPT-Live paths;
- Google Live;
- Gateway relay;
- transcription-only sessions with `mode: "transcription"`, `transport: "gateway-relay"`, `brain: "none"`.

Fit for SimplyLucy: **Very high**.

Use for:

- voice-first command panel;
- customer voice intake;
- Lucy business-partner voice sessions;
- transcript-to-Action-Inbox flow;
- live session steering/status/cancel.

Important OpenClaw behavior:

- Browser never receives standard provider API keys or ChatGPT OAuth tokens.
- Gateway relay keeps provider credentials server-side.
- Voice-originated high-impact actions require exact spoken confirmation before execution.
- Finalized realtime utterances append to active session history.
- Transcription-only sessions broadcast partial/final transcript events.

Recommendation:

- SvelteKit PWA should implement a Talk adapter rather than direct-vendor audio code.
- Start with transcription-only Talk for voice notes/intake.
- Add realtime voice only after cost, auth, and confirmation gates are proven.

### 4. TTS provider adapter

OpenClaw TTS supports outbound voice/audio replies and Talk `stt-tts` mode.

Relevant providers documented:

- Azure Speech
- DeepInfra
- ElevenLabs
- Fish Audio
- Google Gemini
- Gradium
- Inworld
- Local CLI
- Microsoft Edge neural TTS via `node-edge-tts`
- MiniMax
- OpenAI
- OpenRouter
- Volcengine
- Vydra
- xAI
- Xiaomi MiMo

Fit for SimplyLucy: **High**.

Use for:

- spoken summaries;
- customer confirmation prompts;
- Lucy daily briefing;
- voice-note replies on supported channels;
- audio attachments elsewhere.

Recommendation:

- Use provider fallback chain.
- Cache stable TTS output by text hash, provider, model, voice, and policy version.
- Avoid auto-TTS by default; trigger when user asks for audio, when Talk mode is active, or for selected accessibility flows.

### 5. Voice Call plugin

OpenClaw Voice Call plugin supports:

- Twilio, Telnyx, Plivo;
- mock provider for dev;
- outbound notifications;
- inbound calls;
- multi-turn conversations;
- full-duplex realtime voice;
- streaming transcription;
- allowlist policies;
- per-call/per-phone/main session scope;
- max call duration and concurrency caps.

Fit for SimplyLucy: **High, but not first public MVP**.

Use later for:

- “call SimplyLucy anytime” customer phone line;
- Lucy urgent approval calls;
- outbound notify calls;
- voicemail-to-Action-Inbox.

Cautions:

- Twilio/Telnyx/Plivo require a publicly reachable webhook.
- Configure signature verification and allowed hosts.
- Use `mock` provider first.
- Do not set inbound policy to `open` without abuse controls and business policy.

### 6. Channels

OpenClaw integrations list many channels. Relevant for SimplyLucy:

Private/Lucy-facing:

- WebChat
- Google Chat
- SMS
- WhatsApp
- Voice Call
- possibly Slack/Teams only if Lucy uses them

Customer-facing:

- WebChat-like public web assistant surface, but scoped and isolated from private UI;
- SMS for confirmations/reminders later;
- WhatsApp for customers if approved;
- Voice Call after policy and rate limiting.

Operational/admin only:

- Discord, IRC, Matrix, Mattermost, etc., unless a real business workflow requires them.

Recommendation:

- Use web/PWA first.
- Add SMS/WhatsApp/Voice Call only after consent, opt-out, retention, and approval policy are documented.

### 7. Messaging actions / `agent-send`

OpenClaw supports messaging actions: reply, react, route, send through connected channels.

Fit for SimplyLucy: **High but gated**.

Use for:

- draft and proposed replies;
- route-aware send after approval;
- internal status replies;
- customer confirmations.

Policy:

- draft allowed;
- send/react/forward require explicit approval for early phases;
- high-risk content requires Lucy/Engineer confirmation.

### 8. Agents, sessions, subagents, automation

OpenClaw supports delegation, ACP harnesses, background tasks, cron, taskflow, hooks, heartbeat, standing orders, and webhooks.

Fit for SimplyLucy: **Very high**.

Use for:

- `/work` active sessions;
- agent accomplishment histories;
- scheduled briefings;
- customer request triage;
- audit timeline;
- transparent business-partner behavior.

Recommendation:

- Do not hide this behind chat only.
- Surface work sessions and accomplishments as first-class UI objects.

### 9. Mobile companion nodes

OpenClaw Android/iOS nodes expose:

- chat;
- voice;
- approvals;
- screen/camera/location where allowed;
- notifications;
- device-aware automation;
- Wear OS realtime Talk relay through the phone.

Fit for SimplyLucy: **Medium-high now, high later**.

For a Svelte PWA hybrid strategy:

- PWA should work globally in browser first.
- Installable PWA handles many mobile needs.
- Native/hybrid wrapper is justified later if we need background audio, stronger push, contact/camera/filesystem integration, or app-store distribution.
- Do not build native first unless PWA limits block the customer experience.

### 10. Provider/failover layer

Relevant providers:

- OpenAI for realtime/audio and general reasoning;
- Google/Gemini for Live and TTS;
- Deepgram for transcription/audio;
- ElevenLabs for high-quality TTS/voice;
- Azure Speech for telephony/TTS;
- Cloudflare AI Gateway/OpenRouter/LiteLLM for routing/cost control;
- local providers where privacy/cost warrants.

Fit for SimplyLucy: **High**.

Recommendation:

- Use OpenClaw provider abstraction/failover where possible.
- Use Cloudflare AI Gateway or similar for observability/cost governance if compatible.
- Keep voice/audio cost budgets in app settings.

## SvelteKit PWA implementation recommendation

Build SimplyLucy as a SvelteKit app with explicit adapters:

```text
src/lib/openclaw/gatewayClient.ts
  WebSocket connection, auth handoff, reconnect, RPC envelope

src/lib/openclaw/chatAdapter.ts
  chat.history, chat.send, chat.message.get, chat.abort

src/lib/openclaw/talkAdapter.ts
  talk.catalog, talk.client.create, talk.session.create, transcript events, close/steer

src/lib/openclaw/pushAdapter.ts
  PWA notification subscription and approval/attention routing

src/lib/actions/actionStore.ts
  Action Inbox data model, status, approvals, audit events

src/lib/audit/auditStore.ts
  immutable-ish UI records, evidence refs, public-safe summaries
```

Initial routes:

```text
/routes/+layout.svelte        shell, auth state, gateway connection state
/routes/today/+page.svelte    briefing
/routes/talk/+page.svelte     text/voice command
/routes/actions/+page.svelte  Action Inbox
/routes/work/+page.svelte     agent work sessions/accomplishments
/routes/activity/+page.svelte audit timeline
/routes/settings/+page.svelte integrations, voice, spend, notifications
```

PWA pieces:

```text
static/manifest.webmanifest
static/sw.js or Vite PWA plugin output
push notification registration
install prompt UX
offline shell/cache for static assets
network-first for live Gateway data
```

Do not cache private transcripts or message bodies in a broad service-worker cache. If offline draft persistence is needed, use browser storage with explicit encryption/retention decisions later.

## MVP priority order

1. **Static SvelteKit PWA shell** with Action Inbox, Talk placeholder, Work, Activity.
2. **Cloudflare Access protected private preview** at `assistant.simplylucy.app`.
3. **Gateway adapter spike** against OpenClaw WebChat RPCs in private/local mode.
4. **Transcription-only Talk adapter** for voice notes and transcript-to-action.
5. **Web Push/notifications** for approval and agent attention.
6. **TTS summaries** with cheap/provider-fallback and caching.
7. **Voice Call mock provider** before Twilio/Telnyx/Plivo.
8. **Customer public PWA** at `hello.simplylucy.app`, separate from private UI.

## Do not do yet

- Do not expose raw OpenClaw Gateway publicly without Cloudflare Access/trusted proxy and auth design.
- Do not expose OpenMessage/MCP publicly.
- Do not hard-code SimplyLucy to GPT Live or any one voice vendor.
- Do not fork OpenClaw Control UI unless the adapter path fails.
- Do not use native mobile as the first dependency for global access; PWA first.
- Do not build send/filing/payment/publishing actions before approval/audit gates.

## Current recommendation

Use **SvelteKit PWA + OpenClaw Gateway adapters**.

The highest-value OpenClaw adapters for SimplyLucy are:

1. WebChat/Gateway WebSocket for core communication.
2. Talk mode for browser/mobile voice and transcription.
3. TTS provider adapter with caching/fallback.
4. Control UI PWA/Web Push pattern for installability and approvals.
5. Voice Call plugin later for 24/7 phone access.
6. Messaging channels and `agent-send` later for routed customer/Lucy communications.
7. Subagents/automation/heartbeat for transparent work histories and business-partner cadence.

This gives us a PWA/hybrid path that is fast now and durable later.
