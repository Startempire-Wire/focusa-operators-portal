# Portable object model

The public product entrypoint is `index.mjs`. Application/domain services are real ES classes with instance-owned state and constructor-injected dependencies. Svelte components are views over those services; pure schemas, value validation, normalizers and arithmetic remain pure functions. Existing `create*` entrypoints delegate to classes where retained for compatibility; they do not introduce a second state or authority owner.

| Responsibility | Object owner |
| --- | --- |
| Runtime lifecycle and composition | `PortalApplication`, `PortalCoreRuntime`, `PortalChatServer` |
| Settings / cards / connections | `PortalSettingsStore`, `BusinessWidgetBoard`, `PortalConnections` |
| Business sources / records / saved requests | `PortableBusinessSources`, `BusinessRecordsReader`, `BusinessRequestProjection`, `BusinessFeed` |
| Conversation custody / recovery | `ConversationRecords`, `ChatRecovery` |
| Retained worker correspondence | `TeamSessionService`, native `Adapter` |
| Workforce assignments and originals | `WorkforceService`, `BoundedWorkforceDispatcher` |
| Native workforce / source activity / controls | `FocusaNativeTransport`, `NativeWorkforceAdapter`, `NativeCodexActivityReader`, `WorkerSessionControls`, `NativeBusinessBootstrap` |
| Native business policy / readiness / installation projections | Explicit installation adapters in `workforce-installation-adapters.mjs`, `NativeSessionConfigBuilder` |
| Capacity and diagnostics | `WorkforceResourceReader`, `NativeWorkforceDiagnostics` |
| Calendar / saved report / evidence / outlook | `PortalCalendarReader`, `PortalCalendarConfiguration`, `ScopedReportReader`, `UiAiEvidenceReader`, `PredictionHistory` |
| Source-backed updates | `PortalNotificationService` |
| Network and retained-operator recovery | `AdminNetworkView`, `PortalOperatorRecovery`, `NativeRetainedOperator` |
| Provider-scoped record ingestion | `DiscordRecordAdapter`, `DiscordIngestionRuntime`, `ClientProjectionReader` |
| Unified machine transport and diffing | `PortalExtendedControls`, `SourceTreeComparator` |

## Runtime choices

`new PortalApplication({mode:'core', ...explicitSetupOptions})` owns the existing independently scoped standalone core lifecycle. `mode:'full'` selects the retained full conversation/control runtime, with explicitly supplied installation, actors, database paths, native transport, business readers and capability adapters. Both bind loopback only. Static frontend hosting and protected edge authentication remain an installation concern; neither mode invents a customer deployment.

The full runtime uses `x-portal-bridge-secret`, `x-portal-actor`, `x-portal-surface` and the canonical `x-portal-expected-actor-scope` precondition. The established predecessor bridge header convention remains supported only through the explicitly selected legacy CLI mode, not as a new installation default.

## Authority and injection

- Actor lists, supervision/delegation maps, approved native model/resource policies, source contexts, tools, approved target bindings, paths and credential-provider callbacks are explicit server-owned inputs.
- Presentation settings never create a grant. A task, worker response or URL-shaped string never becomes a configured source, publication proof or approved destination.
- The original execution owner retains jobs, receipts, native attachments and runtime controls. The portal projects or controls that owner; it does not create a parallel scheduler, worker registry or permission database.
- New public source paths are tenant-neutral. Prior fixed execution policies survive only as named legacy compatibility exports. New portable native session/role construction requires explicit policy/reviewer inputs.
- Request identities are persisted before possible effects. Scope changes, transport uncertainty and unverified starts remain fenced against duplicate transmission and fallback.

## State and migration

Existing service schemas/append-only histories are retained. The full conversation runtime adds installation identity custody and original conversation-creation receipts to its caller-selected database. An existing unbound conversation database is rejected for explicit migration review, not silently adopted by a new customer. The calendar reader preserves a frozen public scope and private mutable read/cache state. No production database was opened or migrated by source verification.
