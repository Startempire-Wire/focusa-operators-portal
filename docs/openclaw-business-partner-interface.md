# OpenClaw Business-Partner Interface

## Purpose

SimplyLucy should feel like a transparent business partner, not a hidden chatbot or loose automation script.

The UI must let the Engineer and Lucy communicate with the core OpenClaw-backed assistant, understand what agents are doing, review histories, see accomplishments, and intervene before consequential actions.

## Product stance

SimplyLucy is an executive operating partner with:

- a voice and text command surface;
- an Action Inbox for review/approval;
- transparent work history;
- evidence-backed status reporting;
- business-context awareness;
- scoped authority;
- clear escalation to Lucy or the Engineer.

The assistant should be able to say not only "I can do that," but also:

```text
What I found
What I changed
What I drafted
What I need from you
What is blocked
What I will do next
Where the evidence is
```

## Core interface areas

Long-lived UI shape:

```text
assistant.simplylucy.app
  /today       daily briefing and priorities
  /strategy    Chief of Staff strategy and curated official knowledge
  /talk        voice/text command surface
  /actions     Action Inbox approvals and draft review
  /work        active agent work board
  /activity    audit timeline and accomplishment history
  /memory      durable business context and decisions
  /people      contacts, relationship context, route confidence
  /settings    integrations, auth, risk policy, spend controls
```

The MVP can ship a subset, but should not use concepts that conflict with this structure.

The governing operating model is `docs/chief-of-staff-operating-strategy.md`. The `/strategy` viewer is specified in `docs/strategy-markdown-viewer.md`.

## OpenClaw communication model

OpenClaw should be treated as the runtime/coordination layer beneath SimplyLucy.

```text
SimplyLucy UI
  -> command / voice / approval events
  -> OpenClaw runtime or channel layer
  -> tools/connectors/subagents
  -> results and evidence
  -> Action Inbox / Activity timeline
```

The UI should not depend on one provider or one channel. It should be able to communicate with OpenClaw through an adapter later:

```text
AssistantCommand
  id
  actor_id
  channel
  business_context
  text_or_transcript_ref
  requested_outcome
  risk_hint

AssistantResult
  command_id
  status
  summary
  proposed_actions[]
  evidence_refs[]
  audit_events[]
  next_questions[]
```

## Transparency model

Every agent/work session should have a visible history.

Minimum record:

```text
WorkSession
  id
  title
  owner_agent
  assigned_issue_id
  business_context
  status: planned | active | blocked | verifying | complete | failed
  started_at
  last_update_at
  goal
  current_step
  accomplishments[]
  blockers[]
  evidence_refs[]
  changed_files_or_systems[]
  next_step
```

This should feed `/work` and `/activity`.

## Accomplishment reporting

Agents should report accomplishments in business language, not just technical logs.

Good examples:

```text
Created the first Action Inbox MVP plan and linked it in AGENTS.md so other agents follow it.
Verified VPS Tailscale SSH access and confirmed nginx is running.
Prepared the assistant-auth architecture so Cloudflare Access now can evolve into better-auth later.
```

Poor examples:

```text
Ran curl.
Edited file.
Done.
```

## Activity timeline

The activity timeline is the transparent operating ledger.

Event types:

- `plan_created`
- `task_claimed`
- `research_completed`
- `prototype_deployed`
- `credential_required`
- `approval_requested`
- `approval_granted`
- `action_executed`
- `verification_completed`
- `blocked`
- `rollback_performed`
- `handoff_created`

Each event should include:

```text
AuditEvent
  occurred_at
  actor
  channel
  summary
  business_context
  linked_bead
  risk_level
  evidence_ref
  public_safe_summary
```

For MVP static pages, use sample events that match this shape.

## Business-partner behavior

SimplyLucy should operate with a partner cadence:

### Daily

- Morning briefing.
- What needs Lucy's decision.
- What agents accomplished yesterday/today.
- What is blocked.
- What deadlines are approaching.

### During work

- Show active work sessions.
- Provide current step and blockers.
- Ask concise questions only when needed.
- Avoid interrupting Lucy for low-risk internal progress.

### End of work block

- Summarize completed work.
- Show verification.
- Show changed systems/files.
- Show open risks.
- Ask for approval only where necessary.

## Approval and authority

Transparency is not the same as paralysis. Lucy should have real delegated authority, but high-risk acts need review.

Default rule:

```text
Agents can prepare, draft, analyze, summarize, prototype, and verify.
Agents cannot externally send, file, pay, publish, change production systems, or expose private services without the applicable approval gate.
```

The UI should make approval state obvious:

- `safe/internal`
- `draft-only`
- `requires Lucy approval`
- `requires Engineer approval`
- `blocked pending credential/entitlement`

## Voice relationship

OpenClaw has voice/audio adapter and channel capabilities, so SimplyLucy should use OpenClaw as the preferred long-term voice orchestration layer rather than locking the UI directly to one vendor.

Voice should operate through the same transparent pipeline:

```text
voice input from web/mobile/phone/channel
  -> OpenClaw voice/audio adapter
  -> transcript
  -> command
  -> proposed work session or action item
  -> visible status
  -> audit event
```

Voice commands must never bypass action history or approvals.

## Memory and business context

The assistant should have a durable memory surface that records approved operating facts, not raw private evidence.

Examples:

- approved business contexts;
- current public website routing;
- auth decisions;
- sender/signature rules;
- approved risk policies;
- recurring operating rhythms;
- integration status.

Source docs currently include:

- `docs/chief-of-staff-operating-strategy.md`
- `docs/strategy-markdown-viewer.md`
- `docs/business-portfolio.md`
- `docs/relationship-map.md`
- `docs/open-loop-register.md`
- `docs/lucy-voice-profile.md`
- `docs/infrastructure.md`
- `docs/assistant-auth-architecture.md`
- `docs/voice-first-assistant-architecture.md`

## MVP implications

For the first public UI, include at least these visible concepts even if static:

1. **Strategy card** — North star, three current outcomes, plan freshness, and link to `/strategy`.
2. **Talk/command card** — "Ask SimplyLucy" with voice placeholder.
3. **Transcript card** — shows reviewed understanding.
4. **Action Inbox** — proposed actions with approval states.
5. **Work status card** — what agents are currently doing.
6. **Accomplishments card** — recent completed milestones.
7. **Audit/history card** — sample timeline with evidence-style refs.

This makes the MVP a foundation for the real business-partner UI rather than a disposable landing page.

## Do not build

- Do not build a one-off chat UI with no action history.
- Do not make OpenClaw internals the primary Lucy-facing interface.
- Do not expose raw agent shells, raw MCP endpoints, OpenMessage, Gog, or Focusa services publicly.
- Do not allow hidden background actions without a visible activity record.
- Do not close work items until verified.

## Related Beads

- `simplylucy-ht8` — Specify OpenClaw business-partner interface and transparent activity history.
- `simplylucy-p59` — Specify voice-first assistant interaction and audit architecture.
- `simplylucy-u09` — Specify durable assistant auth architecture.
- `simplylucy-847` — Deploy public authenticated Action Inbox prototype.
- `simplylucy-zg1` — Specify SimplyLucy Action Inbox MVP.
