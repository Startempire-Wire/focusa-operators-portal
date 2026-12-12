export type CalendarProvider={id:string;label:string;provenance:'verified-adapter'};
export type CalendarEvent={id:string;calendarId?:string;calendarTimeZone?:string;provider?:CalendarProvider;sourceCheckedAt?:string;sourceState?:'current'|'partial'|'stale';title:string;start:string;end:string;allDay:boolean;startTimeZone:string|null;endTimeZone:string|null;status:'confirmed'|'tentative';href:string|null;location?:string};
export type CalendarSnapshot={schema:'portal-calendar.v1';installationId:string;saveScope:string;source:{provider?:CalendarProvider|null;configurationState?:'connected'|'not-selected'|'selection-unverified';partialReason?:'pagination'|'source-failure'|'mixed'|null;failedSourceCount?:number;selectedCalendarCount?:number;cacheState?:'save-failed';state:'current'|'partial'|'stale'|'unavailable';checkedAt:string|null;windowStart:string;windowEnd:string;timeZone:string;coverage:string;hasMore:boolean;retryAt:string|null};events:CalendarEvent[]};
export function calendarTimeZone(value:unknown):value is string;
export function calendarHref(value:unknown):string|null;
export function calendarEventValid(value:unknown):value is CalendarEvent;
export function assertCalendarSnapshot(value:unknown,installationId?:string|null):CalendarSnapshot;

export function calendarProviderValid(value:unknown):value is CalendarProvider|null;
