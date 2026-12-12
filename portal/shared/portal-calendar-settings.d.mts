import type{CalendarProvider}from'./portal-calendar.mjs';
export type CalendarChoice={id:string;label:string;primary:boolean;timeZone:string;provider:CalendarProvider;readAuthorized:true};
export type MeetingChoice={id:string;label:string;href:string;durationMinutes:number;provider:CalendarProvider;calendarProviderId:'google-calendar';state:'verified';bookingEntitlement:'checked-by-meeting-service';purpose:'general-meeting'|'paid-client-service';sharePolicy:'public-link'|'service-eligibility-required'};
export type CalendarSettings={schema:'portal-calendar-settings.v1';installationId:string;saveScope:string;revision:number;selection:{calendarIds:string[];meetingBindingId:string|null};canEdit:boolean;canSend:boolean;catalog:{state:'current'|'partial'|'unavailable';checkedAt:string|null;hasMore:boolean;calendars:CalendarChoice[];meetingBindings:MeetingChoice[]};qualification:string};
export type MeetingShare={schema:'portal-meeting-share.v1';installationId:string;saveScope:string;settingsRevision:number;recipient:string;subject:string;body:string;href:string;meetingBindingId:string;shareHash:string;delivery:'not-sent';canSend:boolean;sourceCheckedAt:string;qualification:string};
export function assertCalendarSettings(value:unknown,installationId?:string|null):CalendarSettings;
export function assertMeetingShare(value:unknown,installationId?:string|null):MeetingShare;

export function meetingRecipientValid(value:unknown):value is string;
