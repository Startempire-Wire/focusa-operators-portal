# Global 24/7 Customer Interaction Surface

## Purpose

Customers should be able to reach SimplyLucy easily from anywhere in the world at any time of day, while Lucy and the Engineer keep control of sensitive business, tax, insurance, financial, legal, infrastructure, and messaging actions.

This document separates **external customer interaction** from the private **Action Inbox/business-partner UI**.

## Key distinction

There are two different products behind the SimplyLucy assistant idea:

```text
External customer surface
  for clients/prospects/customers to ask questions, submit intake, request callbacks, upload/request next steps, and receive safe status

Private Lucy surface
  for Lucy/the Engineer/agents to review, approve, execute, audit, and manage the business
```

Do not expose the private Action Inbox, OpenClaw internals, OpenMessage, Gog, Focusa, MCP, message stores, or audit evidence directly to customers.

## Desired customer experience

A customer should be able to:

- visit a simple public URL from phone or desktop;
- start a chat or voice interaction quickly;
- request a callback or appointment;
- submit a secure intake request;
- check general next-step status if authenticated/verified;
- receive a transcript or confirmation when appropriate;
- be routed to the right business context without seeing internal routing complexity.

The experience should feel always available, warm, simple, and trustworthy.

## Recommended public surfaces

### 1. Public web assistant

Preferred public entry point later:

```text
https://hello.simplylucy.app/
```

or, if business-specific:

```text
https://help.agiltax.com/
https://hello.simplylucy.app/agiltax
```

Purpose:

- general intake;
- FAQs and safe guidance;
- appointment/callback requests;
- document checklist guidance;
- escalation into Lucy's private Action Inbox.

### 2. Mobile-first chat

Customer-facing chat should work well on mobile browsers. It should not require installing an app.

### 3. Voice interaction

Voice should be supported for accessibility and speed. Because OpenClaw has voice/audio adapter and channel capabilities, use OpenClaw as the preferred orchestration layer when possible:

- push-to-talk on the web;
- phone/voice-call integration later through OpenClaw Voice Call or equivalent;
- provider-swappable transcription/TTS/realtime voice adapters;
- transcript shown to customer for confirmation where useful;
- transcript summarized into an internal Action Inbox item.

### 4. Messaging channels

Candidate channels:

- SMS;
- WhatsApp;
- Google Chat for internal/workspace users only;
- email fallback;
- later OpenClaw channels such as WebChat and Voice Call.

External customers should not interact through raw OpenMessage. OpenMessage, if used, is a private connector for Lucy-side messaging.

## 24/7 operating model

The assistant can be always available, but not every request should be automatically completed.

```text
Customer asks or speaks
  -> transcript / text capture
  -> identity and context check
  -> safe response or intake record
  -> private Action Inbox item if human/business approval is needed
  -> customer receives confirmation and expectation
```

## What the customer assistant may do automatically

Allowed early:

- answer approved general questions;
- collect contact details and preferred callback time;
- explain what information may be needed;
- create an internal intake item;
- provide general status language without exposing private records;
- say when the office/team will review.

Not allowed until explicitly designed and approved:

- give legal/tax/insurance advice as final guidance;
- commit Lucy or Agil Tax to deadlines, filings, payments, positions, coverage, or financial recommendations;
- expose client data or internal notes;
- accept or store sensitive documents without a secure intake policy;
- send messages as Lucy without approval;
- make production system changes.

## Customer identity and privacy

For public customer interaction, authentication may be progressive:

1. Anonymous general question.
2. Lightweight contact capture for callback/intake.
3. Email/SMS verification for case-specific status.
4. Stronger portal authentication for documents or sensitive records.

Do not show sensitive account, tax, insurance, payroll, financial, or document status to an unverified customer.

## Escalation to private Action Inbox

Every customer request requiring human/business judgment should become a private item:

```text
CustomerRequest
  id
  received_at
  channel
  customer_identity_status
  business_context
  transcript_or_message_summary
  requested_outcome
  risk_level
  suggested_next_step
  assigned_to
  action_inbox_item_id
```

Private Action Inbox item then shows:

- customer summary;
- transcript/source;
- suggested response;
- approval requirement;
- due/urgency;
- audit trail.

## Global reliability requirements

To be truly available from anywhere:

- use Cloudflare-proxied public hostnames;
- use Cloudflare Access only for private/admin surfaces, not for anonymous public intake;
- keep private admin UI separate from public customer UI;
- add rate limiting and abuse protection before public chat/voice accepts arbitrary input;
- log operational health without logging private content unnecessarily;
- provide graceful fallback: "We received your request and will follow up";
- monitor uptime and TLS/DNS health.

## Recommended domain split

```text
assistant.simplylucy.app
  private Lucy/Engineer/agent UI
  Cloudflare Access required

hello.simplylucy.app
  public customer intake/assistant
  abuse protection/rate limiting required
  no private data exposure

status.simplylucy.app or activity inside assistant UI
  private activity/audit, not public customer data
```

For Agil Tax, preserve the existing `agiltax.com` site until redesign/migration is approved. Do not replace it with the customer assistant without content inventory and cutover approval.

## Voice and transcription for customers

Customer voice must feed the same audit-safe pipeline:

```text
customer audio
  -> transcript
  -> customer confirmation if needed
  -> internal summary
  -> Action Inbox / safe response
```

Raw audio retention must be explicit. Default preference:

- store transcript and summary;
- avoid long-term raw audio retention unless necessary;
- never store raw customer audio in Git;
- disclose recording/transcription where legally or ethically required.

## MVP slices

### Slice A — private assistant UI

- `assistant.simplylucy.app` behind Cloudflare Access.
- Static Action Inbox with voice/transcript/audit placeholders.
- No customers yet.

### Slice B — public landing/intake form

- `hello.simplylucy.app` or equivalent.
- Simple mobile-first contact/request form.
- No live AI response required.
- Creates a local/private intake record or sends a safe notification only after approved implementation.

### Slice C — public chat with strict scope

- Approved FAQ/safe general response only.
- No private data.
- Rate limited.
- Every actionable request becomes a private Action Inbox item.

### Slice D — public voice intake

- Push-to-talk voice note.
- Transcription provider with spend limits.
- Customer confirms transcript.
- Internal Action Inbox item created.

### Slice E — verified customer portal

- Authenticated customer status/document workflows.
- Separate from anonymous public chat.
- Requires stronger app-native auth and data policy.

## Related docs

- `docs/simplylucy-action-inbox-mvp.md`
- `docs/public-assistant-ui-deployment.md`
- `docs/assistant-auth-architecture.md`
- `docs/voice-first-assistant-architecture.md`
- `docs/openclaw-business-partner-interface.md`
- `docs/business-portfolio.md`
- `docs/relationship-map.md`
- `docs/open-loop-register.md`

## Agent rules

- Do not confuse public customer access with private Lucy/admin access.
- Do not put Cloudflare Access in front of the public anonymous customer intake page unless the page is intentionally private.
- Do protect private/internal surfaces with Cloudflare Access.
- Do not expose private records, client data, OpenMessage, MCP, Gog, Focusa, or agent shells to customers.
- Do not make promises, regulated recommendations, filing commitments, payment commitments, or legal/insurance/tax determinations automatically.
- Do not close implementation tasks until deployed and verified.
