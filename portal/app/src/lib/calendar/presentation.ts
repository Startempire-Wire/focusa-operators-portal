/** Calendar presentation only. Source scope/authorization belongs to the server reader. */
import{assertCalendarSnapshot,calendarHref}from'../../../../shared/portal-calendar.mjs';
import type{CalendarEvent,CalendarSnapshot}from'../../../../shared/portal-calendar.mjs';
export type{CalendarEvent,CalendarSnapshot};
export{calendarHref};
export function calendarSnapshot(value:unknown):CalendarSnapshot{return assertCalendarSnapshot(value);}
export function dayKey(at:number,timeZone:string):string {
 const p=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(at),get=(key:string)=>p.find(v=>v.type===key)?.value;
 return `${get('year')}-${get('month')}-${get('day')}`;
}
export function upcomingEvents(events:CalendarEvent[],now:number,timeZone:string,calendarZone=timeZone):CalendarEvent[] {
 const today=(e:CalendarEvent)=>dayKey(now,e.calendarTimeZone??calendarZone);
 return events.filter(e=>e.allDay?e.end>today(e):Date.parse(e.end)>now).slice().sort((a,b)=>{
  const ad=a.allDay?a.start:dayKey(Date.parse(a.start),timeZone),bd=b.allDay?b.start:dayKey(Date.parse(b.start),timeZone);
  // Ongoing entries appear first, then local day, with all-day before timed entries on that day.
  const ongoing=(e:CalendarEvent)=>e.allDay?e.start<=today(e):Date.parse(e.start)<=now;
  return Number(ongoing(b))-Number(ongoing(a))||ad.localeCompare(bd)||Number(b.allDay)-Number(a.allDay)||(a.allDay?0:Date.parse(a.start)-Date.parse(b.start))||a.id.localeCompare(b.id);
 });
}
export function calendarDate(value:string,locale:string,timeZone:string,dateOnly=false):string {
 try{return new Intl.DateTimeFormat(locale,{timeZone:dateOnly?'UTC':timeZone,weekday:'short',month:'short',day:'numeric'}).format(new Date(dateOnly?value+'T12:00:00Z':value));}catch{return 'Date unavailable';}
}
export function calendarTime(event:CalendarEvent,locale:string,timeZone:string):string {
 if(event.allDay){const last=new Date(Date.parse(event.end+'T12:00:00Z')-86400000).toISOString().slice(0,10);return last===event.start?'All day':`All day · through ${calendarDate(last,locale,timeZone,true)}`;}
 try{const f=new Intl.DateTimeFormat(locale,{timeZone,hour:'numeric',minute:'2-digit'}),a=f.format(new Date(event.start)),b=f.format(new Date(event.end));return dayKey(Date.parse(event.start),timeZone)===dayKey(Date.parse(event.end),timeZone)?`${a}–${b}`:`${a} – ${calendarDate(event.end,locale,timeZone)} ${b}`;}catch{return 'Time unavailable';}
}
