import{test}from'node:test';
import assert from'node:assert/strict';
import{calendarSnapshot,upcomingEvents,calendarDate,calendarTime,calendarHref}from'../app/src/lib/calendar/presentation.ts';
import{validateMenu,MENU_ROUTES}from'../shared/portal-presentation.mjs';
const now=Date.parse('2026-11-28T10:00:00Z'),zone='America/Los_Angeles';
const event=(id,start,end,extra={})=>({id,title:'Review meeting',start,end,allDay:false,startTimeZone:zone,endTimeZone:zone,status:'confirmed',href:null,...extra});
const source={state:'current',checkedAt:'2026-11-28T09:59:00Z',windowStart:'2026-11-28T00:00:00-08:00',windowEnd:'2026-12-28T00:00:00-08:00',timeZone:zone,coverage:'Selected connected calendar only.',hasMore:false,retryAt:null};
const snapshot=events=>({schema:'portal-calendar.v1',installationId:'fixture-one',saveScope:'a'.repeat(64),source,events});
test('chronological upcoming uses real instants, excludes ended records and keeps ongoing first',()=>{
 const rows=[event('offset','2026-11-28T06:00:00-05:00','2026-11-28T07:00:00-05:00'),event('utc','2026-11-28T10:30:00Z','2026-11-28T11:30:00Z'),event('ongoing','2026-11-28T09:30:00Z','2026-11-28T10:15:00Z'),event('ended','2026-11-28T08:30:00Z','2026-11-28T10:00:00Z')];
 assert.deepEqual(upcomingEvents(rows,now,zone).map(e=>e.id),['ongoing','utc','offset']);
});
test('all-day local dates do not shift and exclusive end does not add an extra day',()=>{
 const row=event('day','2026-11-28','2026-11-29',{allDay:true});
 assert.match(calendarDate(row.start,'en-US',zone,true),/Nov 28/);assert.equal(calendarTime(row,'en-US',zone),'All day');
 assert.equal(upcomingEvents([row],Date.parse('2026-11-29T07:59:00Z'),zone).length,1);
 assert.equal(upcomingEvents([row],Date.parse('2026-11-29T08:00:00Z'),zone).length,0);
 assert.equal(upcomingEvents([row],Date.parse('2026-11-29T07:59:00Z'),'UTC',zone).length,1,'source calendar date survives a different display timezone');
 assert.match(calendarTime({...row,end:'2026-12-01'},'en-US',zone),/through Mon, Nov 30/);
});
test('cross-midnight timed ranges retain the next date and configured clock',()=>{
 const row=event('overnight','2026-11-29T07:30:00Z','2026-11-29T09:00:00Z');
 assert.match(calendarTime(row,'en-US',zone),/11:30 PM.*Nov 29.*1:00 AM/);
});
test('aggregate all-day expiry and ongoing order use each source calendar timezone',()=>{
 const at=Date.parse('2026-11-29T07:30:00Z');
 const west=event('west','2026-11-28','2026-11-29',{allDay:true,calendarTimeZone:'America/Los_Angeles'});
 const east={...west,id:'east',calendarTimeZone:'Asia/Tokyo'};
 const tomorrow={...west,id:'tomorrow',start:'2026-11-29',end:'2026-11-30'};
 assert.deepEqual(upcomingEvents([east,tomorrow,west],at,'UTC','UTC').map(e=>e.id),['west','tomorrow']);
 assert.equal(upcomingEvents([west],Date.parse('2026-11-29T08:00:00Z'),'Asia/Tokyo','UTC').length,0);
});
test('unavailable is never a current empty; malformed times, duplicate IDs and unsafe links fail closed',()=>{
 assert.equal(calendarSnapshot(snapshot([])).events.length,0);
 const row=event('a','2026-11-28T11:00:00Z','2026-11-28T12:00:00Z');
 for(const v of [{...snapshot([row]),source:{...source,state:'unavailable'}},{...snapshot([]),source:{...source,checkedAt:null}},snapshot([row,row]),snapshot([{...row,start:'2026-11-28T11:00:00'}]),snapshot([{...row,href:'javascript:alert(1)'}]),snapshot([event('bad','2026-02-30','2026-03-01',{allDay:true})])])assert.throws(()=>calendarSnapshot(v));
 assert.equal(calendarSnapshot({...snapshot([row]),source:{...source,state:'stale'}}).source.state,'stale');
 assert.equal(calendarHref('https://calendar.example/event?token=secret'),null);
 assert.equal(calendarHref('https://user:pass@calendar.example/event'),null);
 assert.equal(calendarHref('https://calendar.example/event?id=original'),'https://calendar.example/event?id=original');
});
test('new Calendar menu keeps legacy owner order/labels/visibility without accepting a missing unrelated route',()=>{
 const legacy=MENU_ROUTES.filter(href=>href!=='/calendar').map(href=>({href,label:href==='/work'?'Cases':href,visible:href!=='/money'}));
 const result=validateMenu(legacy);assert.equal(result[1].href,'/calendar');assert.equal(result.find(e=>e.href==='/work').label,'Cases');assert.equal(result.find(e=>e.href==='/money').visible,false);
 assert.throws(()=>validateMenu(MENU_ROUTES.filter(href=>href!=='/work').map(href=>({href,label:href,visible:true}))));
 assert.throws(()=>validateMenu([...legacy.slice(0,-1),legacy[0]]));
});
