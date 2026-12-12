import test from 'node:test';import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{createArchiveOutlookSource}from'../server/archive-outlook-source.mjs';
const time=Date.parse('2026-11-27T22:00:00Z'),id='a'.repeat(32),text='Saved morning report\n\nThe previous source review identified outstanding replies and records to check before making the next plan.';
function fixture({foreign=false,tamper=false}={}){const calls=[];const read=createArchiveOutlookSource({installationId:'north',now:()=>time,readReports:async request=>{calls.push(request);if(request.actor!=='owner')return{status:403};const body={installationId:foreign?'south':'north',id,reportDate:'2026-11-27',title:'Business review',sentAt:'2026-11-27T17:00:00Z',text,bodySha256:tamper?'b'.repeat(64):createHash('sha256').update(text).digest('hex'),provenance:{sourceState:'sent_verified',deliveryRechecked:false}};return{status:200,body:request.id?body:{installationId:body.installationId,reports:[body]}};}});return{read,calls};}
test('approved original produces a newly dated retrospective assessment without financial numbers or issued prediction',async()=>{const{read,calls}=fixture(),v=await read({actor:'owner',requestedInstallation:'north'});assert.equal(v.status,'connected');assert.equal(v.assessedAt,new Date(time).toISOString());assert.equal(v.sourceCutoff,'2026-11-27T17:00:00Z');assert.equal(v.kind,'archive-assessment-not-issued-prediction');assert.equal(v.reports[0].openingAssessment,text.split('\n\n')[1]);assert.equal(v.reports[0].historical,true);assert.equal(v.reports[0].deliveryRechecked,false);assert.equal(calls.length,2);assert(calls.every(r=>r.actor==='owner'&&r.method==='GET'));assert(!('probability'in v));assert.equal(v.complete,false);});
test('denied actor, foreign installation and changed body cannot expose archive text',async()=>{for(const opts of[{},{foreign:true},{tamper:true}]){const{read}=fixture(opts);const v=await read({actor:Object.keys(opts).length?'owner':'viewer',requestedInstallation:'north'});assert.equal(v.status,'unavailable');assert.equal(v.reports.length,0);assert(!JSON.stringify(v).includes(text));}await assert.rejects(fixture().read({actor:'owner',requestedInstallation:'south'}),/mismatch/);});
test('absent archive remains explicitly unconnected and does not access ambient files',async()=>{const read=createArchiveOutlookSource({installationId:'north',now:()=>time}),v=await read({actor:'owner',requestedInstallation:'north'});assert.equal(v.status,'not-connected');assert.equal(v.reports.length,0);});

function multiReportSource(entries,{failIds=[],tamperIds=[],limit=3}={}){
 const calls=[];
 const bodies=entries.map((entry,index)=>({installationId:'north',id:String(index+1).repeat(32),reportDate:'2026-11-27',title:`Review ${index+1}`,text,bodySha256:createHash('sha256').update(text).digest('hex'),...entry}));
 const read=createArchiveOutlookSource({installationId:'north',now:()=>time,limit,readReports:async request=>{
  calls.push(request);
  assert.equal(request.actor,'owner');
  assert.equal(request.method,'GET');
  if(!request.id)return{status:200,body:{installationId:'north',reports:bodies}};
  if(failIds.includes(request.id))throw Error('protected source failure must not reach the UI');
  const body=bodies.find(row=>row.id===request.id);
  return{status:200,body:tamperIds.includes(request.id)?{...body,text:'unverified changed original'}:body};
 }});
 return{read,calls};
}
test('one unavailable original preserves other independently verified reports with an omission qualification',async()=>{
 const{read,calls}=multiReportSource([{sentAt:'2026-11-27T20:00:00Z'},{sentAt:'2026-11-27T19:00:00Z'},{sentAt:'2026-11-27T18:00:00Z'}],{failIds:['1'.repeat(32)]});
 const value=await read({actor:'owner',requestedInstallation:'north'});
 assert.equal(value.status,'connected');assert.equal(value.omitted,1);assert.equal(value.reports.length,2);assert.equal(value.sourceCutoff,'2026-11-27T19:00:00Z');assert.equal(value.reports[0].role,'latest-readable-assessment');assert.equal(calls.length,4);assert(!JSON.stringify(value).includes('protected source failure'));
});
test('actual instants, not timezone text order, decide which readable report starts the assessment',async()=>{
 const{read}=multiReportSource([{sentAt:'2026-11-27T19:30:00+04:00'},{sentAt:'2026-11-27T16:00:00Z'}]);
 const value=await read({actor:'owner',requestedInstallation:'north'});
 assert.equal(value.sourceCutoff,'2026-11-27T16:00:00Z');assert.equal(value.reports[0].id,'2'.repeat(32));
});
test('duplicate index originals cannot displace a distinct selected report or trigger repeated body reads',async()=>{
 const duplicate='1'.repeat(32);
 const{read,calls}=multiReportSource([{sentAt:'2026-11-27T20:00:00Z'},{id:duplicate,sentAt:'2026-11-27T20:00:00Z'},{sentAt:'2026-11-27T18:00:00Z'}],{limit:2});
 const value=await read({actor:'owner',requestedInstallation:'north'});
 assert.equal(value.reports.length,2);assert.equal(calls.filter(call=>call.id===duplicate).length,1);assert.equal(value.reports[1].id,'3'.repeat(32));
});
test('failed and tampered originals stay unavailable when none can independently pass verification',async()=>{
 const{read}=multiReportSource([{sentAt:'2026-11-27T20:00:00Z'},{sentAt:'2026-11-27T19:00:00Z'}],{failIds:['1'.repeat(32)],tamperIds:['2'.repeat(32)]});
 const value=await read({actor:'owner',requestedInstallation:'north'});
 assert.equal(value.status,'unavailable');assert.equal(value.omitted,2);assert.equal(value.reports.length,0);assert(!JSON.stringify(value).includes('unverified changed original'));
});
