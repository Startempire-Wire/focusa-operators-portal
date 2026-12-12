import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createPortalNotificationService} from '../server/portal-notification-service.mjs';
import {notificationPreferences,createPortalNotificationQueue,NOTIFICATION_SCHEMA} from '../shared/portal-notifications.mjs';
import {createPortalControls,portalControlCatalog,canonicalPortalIntent} from '../shared/portal-agent-controls.mjs';
import {createHash} from 'node:crypto';

const at='2026-11-28T20:00:00.000Z';
function fixture(){
 const db=new DatabaseSync(':memory:');let time=Date.parse(at),reads=0;
 const service=createPortalNotificationService({db,installationId:'office-a',now:()=>time,canRead:actor=>['owner','viewer','agent','developer'].includes(actor),canPublish:actor=>['agent','developer'].includes(actor),canReadTechnical:actor=>actor==='developer',verifyEvidence:async({installationId,producer,event})=>{reads++;assert.equal(installationId,'office-a');assert(['agent','developer'].includes(producer));return{verified:true,currentTransition:true,meaningfulChange:true,installationId,sourceRef:event.sourceRef,transitionRef:event.transitionRef,kind:event.kind,observedAt:event.observedAt,receiptRef:'receipt:'+event.eventId,recipients:event.kind.startsWith('system.')?['developer']:['owner'],completionVerified:event.kind==='work.completed'&&!event.eventId.startsWith('unverified')};}});
 const event=(patch={})=>({eventId:'work-1',kind:'work.started',sourceRef:'assignment:1',transitionRef:'assignment:1:started',observedAt:at,severity:'important',href:'/work',...patch});
 return{db,service,event,proofReads:()=>reads,advance:ms=>time+=ms};
}
function memoryJournal(){const rows=new Map();return{rows,async get(k){return rows.get(k)??null;},async create(k,v){if(rows.has(k))return false;rows.set(k,v);return true;},async set(k,v){rows.set(k,v);},async list({resource,saveScope}){return[...rows].filter(([,v])=>v.resource===resource&&v.saveScope===saveScope&&v.state!=='confirmed').map(([key,record])=>({key,record}));}};}

test('display defaults separate business updates from technical diagnostics and do not replay history',()=>{
 const p=notificationPreferences(),now=Date.parse(at),base={schema:NOTIFICATION_SCHEMA,id:'notification:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',sequence:1,category:'progress',audience:'business',title:'Work started',summary:'The assigned work has started.',severity:'important',href:'/work',observedAt:at,recordedAt:at,verified:true,acknowledgedAt:null};
 const queue=createPortalNotificationQueue({timeZone:'America/Los_Angeles'}),first={...base,kind:'work.started'},second={...base,id:'notification:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',sequence:2,kind:'work.completed',category:'completion',title:'Work ready to review',summary:'The assigned work is finished and ready to review.'};
 assert.deepEqual(queue.ingest([first],p,now),[],'retained history establishes a baseline');
 assert.equal(queue.ingest([second],p,now+1000).length,1);assert.equal(queue.current(now+1000)[0].event.title,'Work ready to review');
 queue.delay(5000);assert.equal(queue.current(now+5000).length,1,'hover/focus delay is bounded and explicit');queue.dismiss(second.id);assert.deepEqual(queue.current(now+5000),[]);assert.deepEqual(queue.ingest([second],p,now+6000),[],'dismissal does not duplicate a retained event');
 const quiet={...p,quietEnabled:true,quietStart:'12:00',quietEnd:'13:00'};assert.deepEqual(queue.ingest([{...second,id:'notification:cccccccccccccccccccccccccccccccccccccccc',sequence:3}],quiet,now),[]);
 const tech={...second,id:'notification:dddddddddddddddddddddddddddddddddddddddd',sequence:4,kind:'system.memory-pressure',category:'technical',audience:'technical',title:'Worker capacity',summary:'Worker capacity is limited by memory pressure.'};
 assert.deepEqual(queue.ingest([tech],p,now+7000),[]);const technicalQueue=createPortalNotificationQueue({timeZone:'America/Los_Angeles',technicalAuthorized:true});technicalQueue.ingest([],p,now);assert.equal(technicalQueue.ingest([tech],{...p,technicalMode:true,categories:{...p.categories,technical:true}},now+1000).length,1);
 assert(!portalControlCatalog().some(v=>v.name==='notifications.publish'||v.name==='notifications.technical.read'));assert(portalControlCatalog({technicalScope:true}).some(v=>v.name==='notifications.publish'));
});

test('canonical owner validates evidence, recipients, completion, idempotency and actor-scoped acknowledgement',async()=>{
 const f=fixture();try{
  const published=await f.service.publish('agent',f.event());assert.equal(published.kind,'published');assert.equal(published.sequence,1);assert.equal(f.proofReads(),1);
  assert.equal((await f.service.publish('agent',f.event())).replayed,true);assert.equal(f.proofReads(),1,'exact replay does not rerun evidence or create an event');
  await assert.rejects(f.service.publish('agent',f.event({sourceRef:'changed'})),e=>e.status===409);
  const owner=f.service.list('owner');assert.equal(owner.events.length,1);assert.equal(owner.events[0].summary,'The assigned work has started.');assert.equal(f.service.list('viewer').events.length,0);assert.equal(f.service.read('viewer',owner.events[0].id).event,null);
  const scope=createHash('sha256').update(canonicalPortalIntent({installationId:'office-a',actor:'owner'})).digest('hex');assert.equal(owner.saveScope,scope);
  const ack=f.service.acknowledge('owner',{operation:'acknowledge',id:owner.events[0].id,requestId:'ack-original'});assert.equal(ack.event.acknowledgedAt,at);assert.equal(ack.receipt.event.id,owner.events[0].id);assert.equal(f.service.request('owner','ack-original').receipt.event.acknowledgedAt,at);assert.equal(f.service.acknowledge('owner',{operation:'acknowledge',id:owner.events[0].id,requestId:'ack-original'}).replayed,true);
  await assert.rejects(f.service.publish('owner',f.event({eventId:'not-a-producer'})),e=>e.status===403);await assert.rejects(f.service.publish('agent',f.event({eventId:'unverified-completion',kind:'work.completed',observedAt:'2026-11-28T19:59:59.000Z'})),e=>e.status===412);
  await f.service.publish('developer',f.event({eventId:'capacity',kind:'system.memory-pressure',href:'/settings'}));assert.equal(f.service.list('owner').events.length,1);assert.equal(f.service.list('developer',{audience:'technical'}).events.length,1);assert.throws(()=>f.service.list('owner',{audience:'technical'}),e=>e.status===403);
  const p=f.service.savePreferences('owner',{operation:'preferences-save',requestId:'settings-original',expectedRevision:0,preferences:notificationPreferences()});assert.equal(p.revision,1);assert.equal(p.requestReceipt.appliedRevision,1);assert.equal(f.service.savePreferences('owner',{operation:'preferences-save',requestId:'settings-original',expectedRevision:0,preferences:notificationPreferences()}).replayed,true);assert.throws(()=>f.service.savePreferences('owner',{operation:'preferences-save',requestId:'settings-original',expectedRevision:0,preferences:{...notificationPreferences(),durationSeconds:8}}),e=>e.status===409);assert.throws(()=>f.service.savePreferences('owner',{operation:'preferences-save',requestId:'other',expectedRevision:1,preferences:{...notificationPreferences(),technicalMode:true}}),e=>e.status===403);
 }finally{f.db.close();}
});

test('typed notification preferences recover the original effect after a lost response without replaying the write',async()=>{
 const f=fixture(),journal=memoryJournal();let posts=0;
 const request=async({method,path,body})=>{const url=new URL(path,'https://office-a.example.test'),input=method==='GET'?Object.fromEntries(url.searchParams):body;if(method==='GET'){for(const k of ['afterSequence','limit'])if(input[k]!==undefined)input[k]=Number(input[k]);}const result=await f.service.execute('owner',{operation:input.operation??'list',...input});if(method==='POST'){posts++;throw Error('synthetic lost response');}return result;};
 try{
  const controls=createPortalControls({installationId:'office-a',request,journal}),input={requestId:'lost-preferences',expectedRevision:0,preferences:{...notificationPreferences(),durationSeconds:9}};
  const saved=await controls.execute('notifications.preferences.save',input);assert.equal(saved.state,'confirmed');assert.equal(saved.result.revision,1);assert.equal(posts,1);
  assert.equal((await controls.execute('notifications.preferences.save',input)).state,'confirmed');assert.equal(posts,1);
  const check=await controls.execute('notifications.request.read',{requestId:input.requestId});assert.equal(check.receipt.requestReceipt.requestId,input.requestId);assert.equal(check.receipt.preferences.durationSeconds,9);
  await assert.rejects(controls.execute('notifications.preferences.save',{...input,preferences:notificationPreferences()}),e=>e.code==='original_intent_conflict');assert.equal(posts,1);
 }finally{f.db.close();}
});

test('tenant installation and producer identity remain server-bound',async()=>{
 const f=fixture();const other=new DatabaseSync(':memory:');try{
  const second=createPortalNotificationService({db:other,installationId:'office-b',canRead:actor=>actor==='owner',canPublish:()=>false,canReadTechnical:()=>false});
  await f.service.publish('agent',f.event());const id=f.service.list('owner').events[0].id;assert.equal(second.read('owner',id).event,null);assert.equal(second.list('owner').events.length,0);assert.throws(()=>second.preferences('agent'),e=>e.status===403);
  assert.equal(JSON.stringify(f.service.list('owner')).includes('receipt:work-1'),false,'private evidence receipt is not exposed in the business view');
 }finally{f.db.close();other.close();}
});
