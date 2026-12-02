# Voice-First Assistant Interaction and Audit Architecture

## Purpose

Make voice interaction, transcription, and audit logging central to SimplyLucy from the beginning, without turning the first public preview into a fragile throwaway.

The goal is a dexterous, long-lived assistant interface where Lucy can speak naturally, review what the assistant understood, approve or correct proposed actions, and later inspect a trustworthy audit trail.

## Product principle

SimplyLucy should not be just a chat box. It should be a **voice-capable operating surface** with an Action Inbox at its center.

```text
Voice / text input
  -> transcript
  -> interpreted intent
  -> proposed action
  -> Action Inbox review
  -> approval / edit / reject
  -> execution only if permitted
  -> audit log + evidence reference
```

This flow applies whether the input comes from WebChat, mobile voice, phone call, Google Chat, SMS, WhatsApp, or a future OpenClaw channel.

## Core loop

Every meaningful interaction should produce four durable records:

1. **Input record**
   - text typed or speech captured;
   - source channel;
   - actor identity;
   - timestamp;
   - device/session metadata where safe.

2. **Transcript record**
   - raw transcript when available;
   - corrected transcript if Lucy edits it;
   - confidence or uncertainty flags;
   - language and translation notes if applicable.

3. **Decision/action record**
   - interpreted intent;
   - proposed action;
   - risk classification;
   - approval requirement;
   - final decision.

4. **Audit/evidence record**
   - what changed, if anything;
   - who approved it;
   - what data/source supported it;
   - verification result;
   - rollback/recovery note if relevant.

## MVP direction

The first public preview at `assistant.simplylucy.app` should still be static/manual-data only, but the UI should visibly reserve the long-term structure:

- Voice command panel.
- Transcript review panel.
- Action Inbox queue.
- Approval decision controls.
- Audit timeline.

The MVP does **not** need live microphone capture yet if that delays launch. It should, however, be designed so adding real voice does not require changing the core UI model.

## Interaction modes

### 1. Push-to-talk command

Lucy presses a microphone button, speaks a command, reviews the transcript, then lets SimplyLucy draft or queue an action.

Example:

```text
Lucy says: "Reply to Maria and tell her I can meet Thursday morning."
Transcript: visible and editable
Intent: draft reply
Action Inbox: pending approval
Execution: blocked until approved
```

### 2. Voice notes to actions

Lucy records a longer note. SimplyLucy extracts tasks, reminders, people, due dates, and questions.

Output:

- summarized note;
- extracted action items;
- uncertain items requiring clarification;
- no external action until approved.

### 3. Hands-free status

Lucy asks:

```text
"What needs my attention today?"
```

SimplyLucy responds with a spoken and visual summary:

- urgent approvals;
- deadlines;
- unanswered messages;
- calendar conflicts;
- blocked items.

### 4. Phone/voice-call channel later

OpenClaw lists Voice Call as an integration surface. This can eventually feed the same transcript/action/audit pipeline. Do not build a separate phone-only workflow that bypasses Action Inbox and audit logging.

## Transcription and voice-provider architecture

Design around provider adapters, not a single provider. The system should support separate adapters for:

- speech-to-text / transcription;
- text-to-speech;
- realtime bidirectional voice;
- offline/local transcription if privacy or cost requires it.

Possible providers/surfaces from OpenClaw ecosystem and current docs include:

- OpenClaw audio adapters and voice/channel capabilities as the preferred orchestration layer when available;
- OpenClaw Voice Call for future phone-style interaction;
- OpenClaw media/speech/search provider integrations observed on the integrations page, including Deepgram, ElevenLabs, Azure Speech, and related speech/media providers;
- browser speech capture for early UI experiments;
- OpenAI/GPT realtime or audio APIs behind an OpenClaw-compatible adapter if API pricing is acceptable;
- local/offline transcription later if privacy or cost requires it.

OpenAI research note, checked with UIAI Engine browser on 2026-09-04:

- OpenAI's realtime/audio docs say realtime sessions are best for low-latency live audio, while request-based audio APIs are best for files, bounded requests, or generated speech that does not need a live session.
- The docs identify `gpt-realtime-2.1` for low-latency voice agents, `gpt-live-transcribe` for streaming transcription, audio transcription models for bounded/file transcription, and speech generation models for text-to-speech.
- OpenAI API pricing page listed realtime/audio generation prices per 1M tokens: `gpt-realtime-2.1` audio input `$32.00`, cached input `$0.40`, audio output `$64.00`; `gpt-realtime-2.1-mini` audio input `$10.00`, cached input `$0.30`, audio output `$20.00`.
- The same pricing page listed transcription estimates: `gpt-live-transcribe` `$0.017/minute`, `gpt-realtime-whisper` `$0.017/minute`, `gpt-transcribe` `$0.0045/minute`, `gpt-4o-transcribe` `$0.006/minute`, and `gpt-4o-mini-transcribe` `$0.003/minute`.
- The pricing page includes an FAQ question, "Is access to the API included in ChatGPT Plus, Business, Enterprise or Edu?" The UIAI browser did not capture the expanded answer in this pass. Do not assume the Engineer's ChatGPT Pro subscription covers API usage until the account billing page or an official expanded FAQ answer confirms it.

Provider selection principle:

```text
Use the best real-time experience only where it matters.
Use cheaper async transcription for normal voice notes.
Cache aggressively where safe.
Keep transcripts/audit records provider-neutral.
```

Adapter contract:

```text
TranscriptionRequest
  audio_ref
  language_hint
  actor_id
  session_id
  source_channel

TranscriptionResult
  transcript_text
  confidence
  language
  segments[]
  provider
  created_at
```

Do not store raw audio in Git. If audio is retained, store it in protected runtime storage with retention rules.

## Cost and caching strategy

Voice should feel premium without creating runaway API costs.

### Recommended cost tiers

1. **Free/local UI tier**
   - Browser text input and push-to-talk affordances.
   - Optional browser-native speech recognition for experiments if available and acceptable.
   - No server transcription cost.

2. **Cheap async transcription tier**
   - Use for voice notes, reminders, non-live dictation, and Action Inbox creation.
   - Provider can be swapped without changing UI.
   - Store transcript plus metadata; avoid retaining raw audio unless needed.

3. **Premium realtime voice tier**
   - Use only for high-value live assistant conversations.
   - Candidate: `gpt-realtime-2.1-mini` first for cost control; consider full `gpt-realtime-2.1` only if quality/latency justifies the price.
   - Add session budgets, time limits, and fallback to async transcription.

4. **Optional local/offline tier**
   - Evaluate if privacy or repeated long dictation makes API cost too high.
   - May be slower or require GPU/CPU capacity.

### Cacheable items

Cache only where it is safe and useful:

- final transcript for a recorded utterance;
- corrected transcript after Lucy edits it;
- language detection;
- intent parse from transcript;
- generated action summary;
- generated draft text;
- TTS audio for stable system prompts, greetings, and repeated UI confirmations;
- embeddings or search indexes over sanitized transcripts if approved.

Do not cache:

- raw secrets;
- OAuth/session tokens;
- one-time codes;
- sensitive raw audio without an explicit retention rule;
- private message bodies in Git or public logs;
- provider request/response payloads that contain more data than the audit policy allows.

### Cache keys

Use content hashes and policy versioning, not private text in filenames:

```text
transcript_cache_key = sha256(audio_hash + provider + model + language_hint)
intent_cache_key     = sha256(transcript_hash + policy_version + parser_model)
tts_cache_key        = sha256(text_hash + voice_id + provider + model)
```

### Budget controls

Before enabling paid voice APIs, add:

- per-session max duration;
- daily/monthly spend limit;
- provider timeout and fallback;
- transcript-size limits;
- no automatic retry storms;
- visible status when premium realtime is active;
- audit event for each paid provider call with cost metadata when available.

### MVP default

For the first public authenticated preview, show the voice/transcript/audit structure but do not enable paid voice APIs. The next practical slice is a local/private transcription demo, then a costed provider evaluation.

Cost-first default after evaluation should likely be:

```text
Async notes/dictation: gpt-4o-mini-transcribe or gpt-transcribe candidate
Live transcript only: gpt-live-transcribe candidate
Live assistant conversation: gpt-realtime-2.1-mini candidate
Full realtime model: reserve for premium sessions if measured value justifies cost
```

These are candidates based on public pricing observed through UIAI; verify current billing and model availability before enabling.

## Audit architecture

Audit logging is not optional. It is a first-class system.

Minimum audit fields:

```text
AuditEvent
  id
  occurred_at
  actor_type: lucy | engineer | assistant | agent | system
  actor_id
  actor_email
  channel
  session_id
  event_type
  target_type
  target_ref
  summary
  before_hash
  after_hash
  evidence_ref
  risk_level
  approval_id
  verification_status
```

For the static MVP, show mock audit events that match this future shape.

For future live actions, audit events must be written before and after execution where possible:

```text
intent_detected
transcript_created
proposal_created
approval_requested
approval_granted_or_rejected
action_started
action_completed_or_failed
verification_recorded
```

## Relationship to Action Inbox

The Action Inbox remains the control center.

Voice is not an alternate path around review. Voice is an input and review modality for the same queue.

Each inbox item should show:

- source: voice, text, message, email, calendar, system;
- transcript or source summary;
- proposed action;
- approval requirement;
- risk level;
- audit trail;
- evidence/source link;
- current owner.

## Risk model

Low-risk examples:

- create a private reminder;
- summarize today's pending actions;
- draft a message without sending;
- mark a sample/demo item reviewed.

Medium-risk examples:

- propose a client reply;
- schedule a meeting draft;
- prepare a document edit;
- classify a portfolio open loop.

High-risk examples:

- send client-facing communication;
- change DNS or infrastructure;
- file/pay/submit anything;
- alter Google Drive/Docs/Sheets records;
- message regulated insurance/tax/legal content;
- expose or import private message history.

High-risk actions require explicit approval and audit evidence. Some may require the Engineer or Lucy specifically, not a generic agent.

## Auth relationship

Use layered identity:

```text
Cloudflare Access
  proves the request reached the app through an approved perimeter identity

Future app-native auth, likely better-auth
  manages roles, sessions, approvals, audit identity, and delegated permissions
```

Voice and audit records should store an actor identity that can start as a Cloudflare Access email and later map to an internal app user.

Do not design voice approvals as anonymous browser events.

## OpenClaw voice relationship

OpenClaw should be the long-term voice orchestration layer where practical. SimplyLucy should avoid hard-wiring the UI directly to one speech vendor if OpenClaw can provide a provider/channel abstraction.

Desired shape:

```text
SimplyLucy UI / phone / channel
  -> OpenClaw voice or audio adapter
  -> transcription / realtime model / TTS provider
  -> transcript + command
  -> Action Inbox + audit log
```

This preserves provider flexibility while keeping voice, transcripts, approvals, and audit records central.

## OpenMessage relationship

OpenMessage may become a private connector for SMS/RCS, WhatsApp, and Signal. It must feed the same pipeline:

```text
message found
  -> proposed reply
  -> Action Inbox item
  -> approval
  -> audited send, if later authorized
```

OpenMessage raw services, databases, MCP endpoints, and pairing state must not be public.

## UI implications

A long-lived SimplyLucy UI should eventually have these permanent regions:

1. **Talk to Lucy / command bar**
   - text input;
   - microphone button;
   - transcript review;
   - quick correction.

2. **Action Inbox**
   - sorted by urgency/risk;
   - approvals and drafts;
   - source/evidence links.

3. **Today view**
   - spoken and visual briefing;
   - deadlines and follow-ups;
   - blocked items.

4. **Activity/Audit timeline**
   - every proposed and executed action;
   - filters by business, person, risk, source, actor.

5. **People/context panel**
   - route selection;
   - relationship confidence;
   - do-not-contact/approval flags.

## MVP slices

### Voice slice 0 — UI placeholder

- Static microphone/voice-command card.
- Static transcript example.
- Static audit timeline example.
- No browser microphone permission yet.

### Voice slice 1 — browser-only local transcription demo

- Local/private only.
- Capture short audio or use browser speech API if available.
- No server-side retention by default.
- Transcript becomes a draft Action Inbox item.

### Voice slice 2 — provider transcription adapter

- Add server-side transcription provider behind auth.
- Store transcript and audit metadata.
- Define raw-audio retention.
- No live external actions.

### Voice slice 3 — voice approvals

- Lucy can approve/reject by voice.
- Require transcript confirmation for approval phrases.
- High-risk actions still require an explicit visual confirmation or stronger step.

### Voice slice 4 — phone/real-time voice channel

- OpenClaw Voice Call or equivalent can connect.
- Must use same transcript/action/audit model.
- No separate unaudited command path.

## Implementation rules for agents

- Do not build one-off voice code that cannot feed the Action Inbox and audit model.
- Do not store raw audio, transcripts, message bodies, or private evidence in Git.
- Do not use voice commands to bypass approval requirements.
- Do not expose transcription providers or webhook endpoints publicly without Cloudflare Access/app auth and a documented abuse/rate-limit plan.
- Do not close Beads issues until implemented and verified.
