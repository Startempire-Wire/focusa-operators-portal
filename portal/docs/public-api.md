# Public API contract —development v1

These paths are served by the independent loopback core. A production front door must authenticate people and bind its own trusted actor before forwarding the private bridge headers. No browser may choose an actor, installation, role, source root or credentials. The bridge is not internet authentication.

| Path | Method | Meaning |
| --- | --- | --- |
| /api/core/health | GET | Exact installed core identity/capabilities; not business acceptance |
| /api/chat/portal-settings | GET/POST | Read, publish, restore and reconcile original CMS request |
| /api/chat/portal-settings?section=connections | GET/POST | Assigned catalog selections, bounded checks and original receipts |
| /api/chat/portal-manifest | GET | Current protected branding manifest |
| /manifest.webmanifest | GET | Same manifest compatibility route |
| /api/chat/widget-board | GET/POST | Board/layout/config/feedback/order, original receipts and restore |
| /api/chat/widget-board/events | GET | Board change stream |
| /api/chat/portal-events | GET | Common semantic local-change stream |
| /api/core/sources | GET | Compatibility business-source read |
| /api/chat/business | GET | Same assigned business response, not a new source poller |
| /api/chat/business/insights | GET | Qualified six-group matter projection, original dates and priority reasons |
| /api/chat/predictions | GET/POST | Explicitly configured local history/ratings and separate scoped source reads |
| /api/chat/technical/network | GET | Explicitly assigned technical read only |
| /api/core/shutdown | POST | Assigned owner only; local administrative action, not a browser business feature |

Private portable transport uses x-portal-bridge-secret and x-portal-actor. The native compatibility CLI mode is separately explicit; it never falls back to another identity or header set.

All reads are private/no-store. Writes require the approved origin and strict existing operation schemas. CMS/board/connection changes preserve expectedRevision and the original requestId; read back the exact original receipt/hash/applied revision rather than treating HTTP200 as independent completion proof. Do not blindly resend an uncertain effect. See packages/agent-setup/PORTAL_CONTROL.md for exact control/journal rules.

The business/insight endpoints are read-only, accept no source selectors and do not issue business actions. IDs are installation-scoped. Recorded amounts cannot become cash; report prose cannot become current obligations. See portable-business-insights.md.

Absent optional services respond honestly. Chat send/history has no fake implementation. Scoped metadata search and saved report reading use their documented typed adapters; absent bindings stay unavailable. Source-level compatibility schema identifiers are retained where needed; those strings do not select a previous installation or its data.

Forecast local-history actions and exact original receipts are available through the typed API/CLI/browser catalog; see [typed forecast controls](typed-forecast-controls.md). Reviewer outcomes and owner usefulness remain separate, with no canonical provider-write authority.

## Derived outlook read

The typed `outlook.evidence.read` command uses this existing `GET /api/chat/business` admission and one shared read-only projection; the raw HTTP route still returns the canonical records snapshot, not a new outlook backend response. UI, private CLI, browser bridge and optional WebMCP reuse the same derived command with optional 7/30/90-day horizon. No client-controlled actor/source scope, provider refresh or prediction-write authority is added. `/today?view=outlook` selects the owner-facing view; default `/today` remains the board. A route is not proof of assigned sources, complete calendars or client forecast acceptance.

## Optional actor continuity precondition

The browser SDK can pin the opaque canonical actorScope in x-portal-expected-actor-scope. After existing authentication, the neutral core recomputes it from its admitted actor/installation and rejects mismatch with HTTP409/code actor_scope_mismatch **before source reads or writes**. This is a precondition, never an actor override or permission grant; existing absent-header transports remain compatible. New bound browser writes require a negative/positive data-free identity handshake proving that the front door forwards and the server enforces the header. Silent ignore leaves mutation tools unavailable. No scope is placed in a URL. Native ingress enforcement and intended-role proof remain separate deployment gates.

## 0.2.0-dev.1 full-runtime operations

The shared `PortalControls` object and existing CLI/browser/WebMCP adapters also expose `conversations.list`, `conversations.create`, `conversations.original.read`, `conversations.messages.read`, `conversations.send`, `conversations.request.read`, `context.read`, `team.sessions.read`, `team.send`, `team.receipt.read`, `references.read`, and the three `conversation.records.*.read` operations. All resolve fixed typed routes through the same authenticated transport; technical controls retain their technical-scope gate. No operation takes an actor, installation, source root or credential from caller input. Sending requires an original ID and durable intent journal; unknown effects are reconciled without replay. Full-runtime HTTP uses the same portable bridge/actor headers and canonical actor precondition.
