# Calendar foundation — portable operator portal

## Requirement and provenance
Engineer requests of November 28, 2026: calendar events are immediately useful business information; show the next useful events as a top homepage row immediately below navigation and provide a dedicated Calendar page. The existing portable business-insights contract describes an agenda projection, but the earlier implementation checklist did not specify these presentation/destination requirements. This is an explicit additive acceptance requirement, not a claim of previous completion.

## Product boundary and operation
Use one authenticated, installation-bound read operation for the homepage and Calendar page, available through the shared API/CLI/supported WebMCP operation contract. The reusable product contains no client name, account, calendar ID, authorized actor, provider credential, business vertical or installation root default. Installation composition selects an already authorized calendar source. Presentation settings never grant calendar access. Read-only means no event creation, invitation, deletion or RSVP is implied by this work.

Calendar entries are scheduled records, not proof of accepted attendance or completed work. Retain original start/end semantics, all-day local dates without timezone shifts, cancellation state, source check time, window/coverage, pagination/partial limits and approved original-event links. Distinguish an actually checked empty window from unavailable, stale, unconnected or partial information. Never replace provider failure with an empty success. Retain prior data as older when refresh fails; clear it on access denial.

## Interface acceptance
- Homepage next/ongoing events immediately below its navigation, before lower-priority cards. Useful date/time/title and source freshness, plus a direct Calendar link.
- Dedicated `/calendar` route with a fuller dated agenda, original-event access, timezone, read window and honest coverage/empty/failure state. No fake monthly cells or event editing controls.
- Fluid phone/tablet/desktop and both themes; real source links remain keyboard/touch accessible; 44px controls; no horizontal overflow or clipped events.
- Both surfaces consume the same canonical reader and refresh through the existing portal event lifecycle, not a new provider poller or scheduler. Avoid moving focused controls during updates.
- Verify source scope and denied actors/foreign installations, all-day and offset/timezone semantics, chronological ordering, bounded/partial pages, safe links, stale/error behavior, empty window, API/CLI parity and actual installed rendering. Browser screenshots are unsealed until native EPWA provenance is genuinely available.

## Browser minimum
At least50 real cloud UIAI browser verifications per changed surface, with visual review and exact artifact/state records. Follow `docs/ui-browser-acceptance.md`; baseline/source/API checks do not satisfy this requirement.

## Evidence stages
Specification saved; implementation, source verification, installed behavior, browser acceptance and Engineer acceptance are tracked separately. Preserve current brand/navigation/guide/Talk/access protections and immutable deployment rollback. No final product packaging or installation script follows from this feature.


### Homepage row correction — Engineer November28
The homepage requires one horizontally scrollable strip of separate event-card boxes at every width, especially phone. A vertically stacked agenda/list is rejected. Show all entries available in the admitted bounded source window, with accessible44px previous/next controls and native sideways scrolling; do not claim infinite or complete provider coverage. Keep the dedicated Calendar page as the fuller agenda. Restart minimum50 browser acceptance for the corrected homepage artifact; prior vertical-list observations do not count.
