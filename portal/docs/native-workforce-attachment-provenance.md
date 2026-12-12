# Native workforce attachment provenance

Reviewed against Focusa v0.9.212 source and the installed Pi extension. This is an integration rule, not a new identity issuer or grant.

## Two different attachment objects

The daemon's `/v1/attachments/list` describes runtime session-to-thread attachments. Its core `Attachment` has session ID, thread ID, role and attached time. It is not a list of the string `attachment_id` used by Context sources and project role profiles. An empty result cannot prove that every role/context integration is unavailable.

For Pi, that field comes from the adapter's typed `AttachmentKey`: Workstream scope, instance, actual Pi session and attachment identity. The installed extension's `state.ts`, `session.ts` and `index.ts` were checked against the corresponding official v0.9.212 source and matched exactly.

## Supported origin

- The adapter receives the actual Pi session identity from its session manager.
- Its bootstrap key is initially host-scoped, not project authority.
- After safe project selection and verified scope binding, `promoteCurrentSessionAttachment` verifies the same session and rekeys that runtime into the exact project/continuity. It preserves the bootstrap attachment identity rather than inventing a second session.
- The adapter publishes the resulting `FOCUSA_ATTACHMENT_KEY_V1` inside that runtime. Consumers must resolve this real key and preserve its exact scope.
- Role grounding must match the same project, continuity and attachment as the actual native Context source, claim or Workspace Artifact.

Do not generate a plausible UUID, use a portal request reference as an attachment, or copy an unrelated OpenClaw temporal session ID into that field. A generic non-Pi process without the published Pi key is not proof that a real native Pi runtime cannot establish one.

A native session may need to bootstrap before its adapter key can be observed. Creating a session, starting its process, achieving verified scope promotion, grounding a role, dispatching assigned work and accepting a result remain separate verified stages. Do not call a bootstrap/configuration-only run a functioning business employee.

## Source references

- [Typed attachment runtime and promotion](https://github.com/Startempire-Wire/focusa/blob/v0.9.212/apps/pi-extension/src/state.ts)
- [Actual Pi session startup and verified project promotion](https://github.com/Startempire-Wire/focusa/blob/v0.9.212/apps/pi-extension/src/session.ts)
- [Session-bound extension routing](https://github.com/Startempire-Wire/focusa/blob/v0.9.212/apps/pi-extension/src/index.ts)
- [Attachment isolation regression test](https://github.com/Startempire-Wire/focusa/blob/v0.9.212/apps/pi-extension/tests/spec104-attachment-runtime-isolation.test.mjs)
- [Role-profile grounding checks](https://github.com/Startempire-Wire/focusa/blob/v0.9.212/crates/focusa-api/src/routes/role_profiles.rs)

Source/schema readiness is not a live native employee, permission grant or accepted business outcome. The integration must retain actual startup, source registration, profile review, assignment and result receipts before making those claims.
