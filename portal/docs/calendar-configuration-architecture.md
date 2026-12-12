# Calendar configuration and meeting-link integration

Tracker: `simplylucy-tcm`, delegated from the calendar foundation task. This is a source implementation and acceptance map, not a production or browser-completion claim.

## Boundaries and reuse

The existing widget Connections owner requires actual widget/card types. Calendar selection is not a widget and must not be represented as a fake bookings card. The new calendar-specific owner uses the existing installation core database, revision/CAS pattern, private control intent journal and canonical UI/API/CLI/WebMCP operation registry. It does not add a scheduler, worker loop, account, OAuth grant, calendar creation or provider write. The already functional Connections Settings component is now mounted beside calendar settings; no duplicate connection wizard is introduced.

Provider identity, approved account, raw calendar IDs, credentials, public meeting-page origins, Cal event/owner/schedule binding, cache locations, actor roles and sender signature are private deployment bindings. Neutral product defaults connect nothing. New calendar selection means adding an already authorized calendar to this portal, never creating or sharing a provider calendar. Missing connections belong to the assigned operating partner; the owner is not asked to run technical setup commands.

## Owning source path

- `gog-calendar-catalog.mjs` reads only the explicitly bound account's actual Google calendar catalog. It excludes free/busy-only grants, publishes opaque installation/source-qualified calendar references and safe display metadata, and resolves selected refs back to the same protected provider binding. Revoked/unknown refs cannot fall back to another calendar. A new account/provider identity requires a new immutable account source ID; catalog refs and cache bindings must not be reused across that change.
- `cal-meeting-binding-catalog.mjs` reads the exact configured native event type and schedule and checks their owner/binding identities. It publishes Cal.diy metadata only after that read. Purpose is an explicit protected installation classification, not inferred from URL, title or the first event in a list.
- `portal-calendar-configuration.mjs` owns saved selection, meeting binding and immutable original requests. Each local configuration save has a fresh authorized catalog check, current revision, original request/hash and readback. Actor, installation and provider bindings are server-owned. Viewers cannot gain edit/send authority through a request field.
- `configured-calendar-reader.mjs` aggregates only currently selected, currently catalog-authorized sources, caps the response, preserves real offsets/all-day exclusive ends, and exposes incompleteness. Each event has its trusted `provider`, authorized `calendarId`, source calendar IANA `calendarTimeZone`, original `sourceCheckedAt` and `sourceState`; all-day expiry must follow that calendar timezone rather than the aggregate display timezone. IDs are stable projection hashes of calendar reference plus provider event ID, not newly issued provider IDs. A common root provider is present only when every selected provider matches. Google Calendar event provenance does not imply Cal.diy created the event.
- `CalendarSettings.svelte` provides authorized source selection, meeting-page selection and exact recipient/message review. Existing Connections Settings is also visible. `MeetingLinkActions.svelte` provides the same canonical review/copy/send controls, compactly mounted on the dedicated Calendar page and Office/today overview (also the homepage wrapper), without changing the carousel internals or creating another rule owner.

## Canonical interface parity

The shared portal registry exposes:

| Operation | Effect |
| --- | --- |
| `calendar.read` | Read selected calendars with coverage and provider provenance |
| `calendar.settings.read`, `calendar.catalog.read` | Read saved choices and authorized source catalog |
| `calendar.connection.add`, `.remove`, `.select` | Revision-checked portal connection selection only |
| `calendar.settings.request.read` | Reconcile the original saved choice |
| `meetings.bindings.read`, `meetings.binding.select` | Read/select an already verified native meeting page |
| `meetings.share.prepare` | Prepare one recipient-specific exact link/message; no send |
| `meetings.share.send` | Explicit reviewed original through an attached governed sender |
| `meetings.share.request.read`, `.reconcile` | Inspect/reconcile retained original evidence; never send again |

HTTP owners: `GET /api/chat/calendar`; `GET/POST /api/chat/calendar/settings`; `GET/POST /api/chat/calendar/share`. POST accepts only named typed operations and the existing authenticated actor/installation bridge. Browser-supplied accounts, calendar URLs, credentials and foreign source refs are refused. The privileged CLI uses the same canonical controls and private configuration, not an arbitrary HTTP proxy.

`portal-calendar-mcp.mjs --config /absolute/private-control.json` is an actual client-started stdio MCP process, distinct from browser WebMCP. It exposes only these canonical calendar/meeting operations, initializes protocol `2025-06-18`, reads bounded UTF-8 newline JSON-RPC and terminates with its input stream. It installs no service or clock. Its framing and lifecycle follow the [MCP transport](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) and [lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle) contracts. Source tests exercise the executable process against the real local authenticated core. Source availability is not proof it has been registered in an agent's actual MCP client. Browser WebMCP availability must be observed; unsupported browsers retain the explicit browser bridge, not a fabricated native MCP claim.

## Meeting authority and email custody

Cal.diy owns meeting/booking state; Google Calendar is its calendar underlay, not a second portal scheduler. A native binding read is transport/binding readiness only. It does not establish a client's paid entitlement, complete foundation readiness, appointment, attendance, provider acceptance or calendar-event receipt. Binding purpose is `general-meeting` with `public-link`, or `paid-client-service` with `service-eligibility-required`. Generic sharing rejects the latter until a separate recipient-specific service-eligibility connection exists. Website/App/VIP client-directory joins are explicitly later work and are not guessed here.

Preparing a link requires one explicit recipient and shows the exact subject/body/link. Copying a link, opening the meeting portal and preparing an email are not booking or sending. The source default sender is disconnected; UI and catalog say so honestly. A deployment may inject only a governed sender/reconciler satisfying the existing email-custody/audit contract—not the cleanup writer as an outbound sender and not a blind `gog gmail send` call.

The sender port receives exact `installationId, actor, requestId, requestHash, recipient, subject, body, contentHash, meetingBindingId, signal`. `contentHash` is SHA256 of canonical JSON `{recipient,subject,body}`. The core durably retains that exact original intent before any possible effect. A positive receipt must echo scope/original hash and provide `state:sent`, an audit reference, verified custody and independently verified provider readback. Signature is private installation presentation, never a tenant default in neutral source.

Lost, timed-out or malformed effects remain uncertain and fence replacement emails. The reconciler receives the retained original recipient/message/hash rather than recomputing today's link, performs a bounded read-only check at most once per minute per original, and never invokes the sender. Stable RFC822 Message-ID, raw-file write-ahead custody, shared provider admission/Retry-After and authoritative Sent reconciliation belong to the protected sender adapter. No email, booking, RSVP or payment was sent during source verification.

## Verification and exact unfinished work

Current isolated source checks cover real core/API → CLI and actual stdio MCP, local selection persistence, CAS/replay/conflicting reuse, foreign actor/installation/ref denial, revoked catalogs, native Cal identity mismatch, per-event provenance, paid-service sharing refusal, exact reviewed message, lost-response fencing and reconciliation without a second effect. UI diagnostics and build are checked separately. Those are not intended-user browser acceptance.

Private off-service metadata inspection found one actual readable primary Google calendar and a matching current Cal event/owner/schedule binding with a 45-minute event; no second provider/calendar was invented. Neutral multi-calendar fixtures verify software behavior only.

Remaining before production acceptance:

1. Parent review/merge and complete source/provenance checks; explicit protected deployment catalog/roles/initial-selection and meeting-page purpose/URL binding.
2. Attach the existing governed outbound email custody/audit sender and precise reconciliation port; default `canSend:false` is not live email delivery.
3. Explicitly rebind the existing single calendar status function to the actual aggregate owner, not a retired primary cache. Its stable cacheBinding covers installation, source, immutable account/catalog scope and window; the cache separately records a selected-calendar digest. A frozen server-only descriptor exposes the actual canonical core SQLite file from PRAGMA database_list plus protected explicit initial-selection digest/count. The existing fixed child must open that pinned DB read-only, query only portal_calendar_revisions for the pinned installation, derive current selected-ID digest/count (or use the protected initial values only when there are no rows) and pass that independent selectionProof to the v2 probe. A JS callback or a cache-provided expected hash is not authoritative. Aggregate data without independent proof fails closed; changed selection is waiting/not-read, intentional empty selection is not an outage, and pagination is not a provider failure. Private host/schema/digest/whitelist review remains required before activation. No fake widget or new clock.
4. Parent activation with rollback, real intended-actor API/CLI/MCP consumer checks and at least **50 real cloud UIAI Settings/meeting-action observations after final UI source**, including visual inspection, phone/desktop, themes, keyboard, denied scope, preparation/review and synthetic multi-calendar behavior. Earlier carousel checks do not count for this changed Settings UI.
5. Observe actual native browser WebMCP support without experimental flags. Unsupported native support and an unconfigured MCP client remain exact separate boundaries.

### Aggregate status and current host limitations

The aggregate cache retains authorized per-source snapshots with their original check times, rather than freshening held rows when another source succeeds. Failed-source count and partialReason distinguish pagination, source failure and mixed cases. checkedAt/retryAt comparisons use parsed instants across offsets while retaining original values. An intentional zero selection records configurationState:not-selected, checkedAt:null and no provider read; parent UI should link Settings without describing a technical outage. Event locations containing URLs, addresses that are email-shaped or credential-like assignments are omitted from default display; join material is not copied as location text.

SourceChoice rows reuse the independently reviewed SourceBadge library and licensed Google artwork. Cal.diy has a neutral fallback icon unless approved artwork is supplied. External meeting links have a visible new-tab cue. The actual production cloud browser currently reports secureContext=true but navigator.modelContext/registerTool unavailable; no experimental flags or polyfill were enabled. That does not invalidate the separate real stdio MCP source/process tests or claim an installed MCP client registration.
