<!-- br-agent-instructions-v1 -->

---

## SimplyLucy Foundational Operating Context

These are established operating facts. Agents must consult this section, the relevant `docs/` specifications, and Beads before asking the Engineer to repeat foundational information.

### Identity and accounts

- Simply Lucy is being built as an empowered executive assistant with broad operational authority in the business areas delegated by the Engineer.
- Refer to Verious Smith III as **the Engineer**.
- `agiltax@gmail.com` is Lucy's established Google identity and default account for Gmail, Calendar, Drive, Contacts, Docs, Sheets, and related Google services.
- The login item for Lucy's Google account exists in Bitwarden. Retrieve credentials only at runtime; do not ask the Engineer to reconfirm the account merely because OAuth authorization is pending.

### Executive context

- Treat `docs/chief-of-staff-operating-strategy.md` as the canonical iterable strategy for portfolio prioritization, worker assignment, operating cadence, decision rights, and the SimplyLucy control plane.
- Consult `docs/strategy-markdown-viewer.md` before implementing the private `/strategy` knowledge surface; render only allowlisted sanitized official documents and never protected evidence or arbitrary paths.
- Every spawned worker must receive the strategy's assignment packet: outcome, issue/owner, business context, scope/exclusions, authority, worktree/resources, inputs, acceptance criteria, evidence/reporting, and handoff.
- Consult `docs/lucy-voice-profile.md`, `docs/business-portfolio.md`, `docs/ecommerce-activity.md`, `docs/social-media-platform-audit.md`, `docs/social-media-operations.md`, `docs/relationship-map.md`, and `docs/open-loop-register.md` for communication, marketing, and business-routing work.
- Current portfolio evidence strongly supports Agil Tax, Preem Life, and SimplyLucy as active operating contexts; it identifies Preeminence Staffing and Alliance Cleaning as legacy contexts requiring current-status confirmation.
- Rest Ezzz appears closely managed or affiliated, but legal control remains unverified. Learn with Lucy, author/content work, individual ecommerce-store ownership, rental/property activity, and exact legal/licensing structures remain provisional classifications.
- Historical Amazon/Walmart marketplace activity is high-confidence, but owned, affiliated, client, partner, vendor, education, and investment evidence is mixed. Resolve the acting entity before using ecommerce evidence.
- Never infer ownership merely because a business or account appears in Gmail, Calendar, Drive, Contacts, Bitwarden metadata, or platform notifications. Preserve the distinction among owned businesses, legacy businesses, clients, partners, vendors, personal activity, and stored-but-stale account metadata.
- A vault item or notification is not proof of social account control. Do not log in, recover, publish, advertise, message, alter, archive, or delete a social account until its owner, official handle, administrators, MFA/recovery ownership, brand context, and assignment authority are verified.
- Social content must pass brand, privacy, claims, and regulated-content review. Never request sensitive tax, identity, banking, payroll, insurance, or marketplace records through social direct messages.
- Audit-derived open loops are candidates, not authorization to send, pay, file, publish, or alter external systems. Apply the review gates recorded in `docs/open-loop-register.md`.

### Authority and approvals

- Do not silently reduce Lucy to a read-only observer. Read-only access may be appropriate for a particular audit assignment, but it is not the default design for Lucy's overall authority.
- Preserve capabilities required for approved executive-assistant work, including sending and organizing email, managing calendars, editing and organizing files, maintaining contacts and tasks, and performing delegated operations.
- Apply safeguards through scoped delegation, auditability, protected credentials, evidence, reversibility, and explicit rules for high-risk actions—not by inventing unrequested global restrictions.
- Do not treat a backlog item or an earlier exploratory idea as approval to create a new security policy, custom restricted binary, integration, installation, or lengthy build. Confirm consequential policy choices with the Engineer first.
- Distinguish an established identity or credential location from an incomplete authorization flow. Do not repeatedly ask for facts already recorded unless sources conflict or there is evidence they are stale.

### Software currency

- Use the most recent stable production release of managed software unless a documented compatibility constraint requires otherwise.
- Verify latest versions against authoritative sources, verify signatures or checksums where available, test compatibility and service health after upgrades, and document any intentional pin.
- Do not use preview, beta, release-candidate, or nightly software unless the Engineer explicitly approves it.

### Secrets and source of truth

- Bitwarden is the source of truth for credentials. Never commit or expose passwords, tokens, private keys, recovery codes, OAuth client secrets, or session material.
- Retrieve secrets at runtime through `bw`, `rbw`, or an approved protected keyring. Never copy plaintext Pi authorization files between machines.
- Keep `agiltax-cloud/SimplyLucy` private unless the Engineer explicitly approves publication.
- Treat `docs/infrastructure.md` as the living infrastructure source of truth and update it with verified infrastructure changes.
- Use `openclaw/gogcli` as Lucy's standard Google Workspace CLI unless the Engineer approves a replacement.

### Parallel-agent coordination

- Current MVP coordination path: consult `docs/multi-agent-implementation-plan.md`, `docs/simplylucy-pwa-openclaw-roadmap.md`, `docs/simplylucy-action-inbox-mvp.md`, `docs/assistant-auth-architecture.md`, and `docs/public-assistant-ui-deployment.md` before working on OpenClaw, Focusa, OpenMessage, messaging, assistant UX, auth, DNS, or the VPS assistant surface.
- Do not close Beads actions/issues until the work is actually completed and verified; keep partially completed or blocked work open with notes/status updates.
- Parallelize independent work through Windows Terminal panes now and Focusa Silent Sessions when entitlement is active.
- Windows Terminal panes do not isolate files. Use separate Git worktrees and branches for concurrent writers.
- Assign one Beads issue and one explicit owner per worker. Avoid files, hosts, credentials, installers, OAuth flows, or issues owned by another active agent.
- System-wide installers, PATH changes, credential operations, OAuth authorization, shared infrastructure, and other singleton resources must have one active owner at a time.
- A designated lead agent integrates reviewed work, updates shared source-of-truth documents, synchronizes Beads, and pushes reviewed commits.

## Beads Workflow Integration

This project uses [beads_rust](https://github.com/Dicklesworthstone/beads_rust) (`br`/`bd`) for issue tracking. Issues are stored in `.beads/` and tracked in git.

### Essential Commands

```bash
# View ready issues (open, unblocked, not deferred)
br ready              # or: bd ready

# List and search
br list --status=open # All open issues
br show <id>          # Full issue details with dependencies
br search "keyword"   # Full-text search

# Create and update
br create --title="..." --description="..." --type=task --priority=2
br update <id> --status=in_progress
br close <id> --reason="Completed"
br close <id1> <id2>  # Close multiple issues at once

# Sync with git
br sync --flush-only  # Export DB to JSONL
br sync --status      # Check sync status
```

### Workflow Pattern: High-Level Planning → Specs → Tasks → Code

Use this project as a planned operating-system workspace, not an ad-hoc script pile. Work should flow through these stages:

1. **High-Level Planning**
   - Clarify the desired outcome, constraints, security posture, affected machines/services, and success criteria.
   - Update or create a planning/spec document under `docs/` for any consequential infrastructure, credential, automation, or integration change.
   - Do not begin implementation until the plan/spec is clear enough to produce verifiable tasks.

2. **Specs**
   - Treat `docs/*.md` files as living specs and operational records.
   - Each spec should describe purpose, scope, dependencies, secret-handling rules, rollout steps, verification, rollback/revocation, and remaining work.
   - Keep specs sanitized: never record plaintext secrets, tokens, private keys, recovery codes, or session material.

3. **Tasks in Beads**
   - Convert specs into Beads epics/features/tasks before coding.
   - Use `br ready` to find actionable work and `br show <id>` to understand scope and dependencies.
   - Prefer small, verifiable tasks over broad long-running items.
   - Model blockers explicitly with Beads dependencies when work requires human authorization, secrets, entitlement activation, upstream review, or another task.
   - Claim work with `br update <id> --status=in_progress` before changing files or systems.

4. **Code / Configure / Operate**
   - Implement only the claimed task's scope.
   - Keep generated artifacts, local runtime state, logs, binaries, cloned upstream repositories, credentials, and machine-local overrides out of Git.
   - For multi-agent work, avoid touching files, hosts, credentials, or Beads issues claimed by another active agent.

5. **Verify, Record, and Close**
   - Run the relevant checks, smoke tests, health probes, dry runs, or manual verification.
   - When browser/UI verification is useful, use EPWA/Evidence PWA through UIAI Engine where available; until EPWA is fully shipped, use UIAI Engine browser captures/diagnostics as interim evidence and record the evidence summary without committing generated evidence artifacts or sensitive content.
   - Update the associated spec/docs with final state, evidence summary, and remaining work.
   - Close completed Beads tasks with a reason that includes what was verified.
   - Run `br sync --flush-only` before committing.

### Key Concepts

- **Dependencies**: Issues can block other issues. `br ready` shows only open, unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers 0-4, not words)
- **Types**: task, bug, feature, epic, chore, docs, question
- **Blocking**: `br dep add <issue> <depends-on>` to add dependencies

### Session Protocol

**Before ending any session, run this checklist:**

```bash
git status              # Check what changed
git add <files>         # Stage code changes
br sync --flush-only    # Export beads changes to JSONL
git commit -m "..."     # Commit everything
git push                # Push to remote
```

### Best Practices

- Check `br ready` at session start to find available work
- Update status as you work (in_progress → closed)
- Create new issues with `br create` when you discover tasks
- Use descriptive titles and set appropriate priority/type
- Always sync before ending session

<!-- end-br-agent-instructions -->
