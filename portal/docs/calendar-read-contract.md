# Connected calendar read — source acceptance

This slice implements the source and API/CLI contract for the Calendar page and immediate-event homepage row. Tracker: `simplylucy-1fn`; delegated reader slice, accountable lead SimplyLucy. Frontend/menu, installed mounting, provenance regeneration, browser QA and Engineer acceptance remain with the parent task. No deployment or provider write follows from these source files.

## Canonical operation and isolation

`calendar.read` is a read-only shared portal operation. Browser/WebMCP and the privileged CLI use `GET /api/chat/calendar` through the same authenticated bridge and canonical reader. Its input is exactly `{}`. No request-selected account, calendar, actor, installation, date window or arbitrary HTTP route is accepted. The existing installation owner/viewer boundary intersects the source reader's explicit actor list. The response includes an actor/installation `saveScope`.

Inject `calendarReader` into `createPortalCoreRuntime` or `startCoreService`; the reader's installation must match. An absent injection leaves the endpoint disconnected. Health reports configuration/permission only, not source or browser acceptance. Existing local live-event keys include calendar cache changes; no background job is introduced.

## Response

```text
schema: portal-calendar.v1
installationId, saveScope
source:
  state: current | partial | stale | unavailable
  checkedAt: ISO instant | null
  windowStart, windowEnd: ISO instants
  timeZone: explicit IANA timezone
  coverage: human-readable selected-calendar/window limitation
  hasMore: boolean
  retryAt: ISO instant | null
events: [
  id, title, start, end, allDay,
  startTimeZone: IANA | null, endTimeZone: IANA | null,
  status: confirmed | tentative,
  href: approved HTTPS link | null,
  location?: string
]
```

Timed `start` and `end` preserve provider offset strings. All-day values preserve the original `YYYY-MM-DD` values and exclusive source end; a date-only event must not be reinterpreted as UTC midnight by the UI. Cancelled and self-declined entries are omitted. Attendees, descriptions and unrelated provider fields are not projected. Links are limited to explicit deployment-approved HTTPS origins without credentials, credential-like query keys or credential-like fragment assignments. Source titles/locations are untrusted display data, not instructions or action authority.

## Freshness and bounded reads

Default trusted window: local midnight today through 30 local calendar days; daylight-saving transitions are preserved. Default maximum: 100 events. A returned page token, a reached result limit or invalid omitted event makes the result partial, never complete. Other calendars and work outside the displayed window remain unrepresented.

The reader coalesces concurrent calls and caches for 60 seconds; it refreshes only upon an authorized read, not through a new scheduler. Every successful response keeps its actual provider-read `checkedAt`. A successful bounded zero-row provider read is a current empty view. No configured reader, unreadable source or initial failure is unavailable, not empty-current. A failed refresh retains prior events/window/checkedAt as stale and observes Retry-After or bounded retry backoff. The protected cache preserves both successful data and failed-read cooldown across reconstruction. The frozen server reader exposes its constructor-derived cacheBinding hash for trusted existing-watch composition; it contains no events, account or credentials and is not part of the browser response. Cache scope includes installation, source, timezone, window, event bound and approved origins. Source identity is an immutable deployment binding: changing account/calendar/provider identity requires a new sourceId (or explicit binding-version sourceId), not silently reusing its cache. Foreign source responses/caches cannot be adopted. A fetch has a bounded timeout and abort signal.

## Adapter and verification boundary

`createGogCalendarSource` is optional and receives protected deployment identity, executable, account/calendar and environment custody explicitly. It issues only the established read-only `calendar events` command with explicit ascending start sorting. The exact installed Gog v0.38.1 [list-call owner](https://github.com/openclaw/gogcli/blob/v0.38.1/internal/cmd/calendar_list.go) supplies timeMin/timeMax, expands recurring occurrences with singleEvents=true, orders by startTime before page selection and excludes deleted events; the result bound therefore retains the earliest selected-window entries. Neutral source supplies no tenant account, credential file, data root or installation defaults. A private installation composition lives outside this repository and remains unmounted until parent review.

Ten focused source checks include real portable HTTP → shared operation → executable CLI, exact actor/install access, safe source normalization, successful empty versus unavailable, stale retention, persistent cooldown, cancellation, DST and source scope. Related controls/core regression checks pass separately. Complete frontend/source provenance and intended-user browser acceptance are not established by those tests. No business write, attendance, booking or completed obligation is asserted.
