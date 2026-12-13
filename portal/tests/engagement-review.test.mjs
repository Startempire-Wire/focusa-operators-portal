import test from 'node:test';
import assert from 'node:assert/strict';
import {assessment, agreementPack, reviewRoom} from '../server/engagement-review.mjs';
import {engagementView} from '../server/engagement-view.mjs';
const id='fixture',revision='r1';
const snapshot={synthetic:true,tenant:'A',id,revision,starterDigest:'a'.repeat(64),workflows:[{id:'triage',sources:['crm']}],sources:[{id:'crm',status:'observed',evidence:'fixture1'}],tasks:['OD-013','OD-036'].map((module,i)=>({module,id:module,workflow:'triage',qty:1,role:'engineer',owner:'fixture',basis:'assumption',hours:[1,2,3],after:i?['OD-013']:[]}))};
const config={snapshot,members:[{tenant:'A',actor:'Ada',engagement:id,roles:['reviewer','signer']}],now:()=>1,session:async req=>req.fixture,origin:'https://example.invalid',csrf:{verify:async()=>false,issue:async()=>'fixture'}};
const req={method:'POST',csrfVerified:true,fixture:{tenant:'A',actor:'Ada',engagement:id,verified:true,revoked:false,expires:2}};
test('first outcome is scoped, escaped and cannot authorize work',async()=>{
 const s=structuredClone(snapshot);
 s.workflows[0].goal='Find <unassigned> requests';
 s.firstOutcome={workflow:'triage',owner:'Manager',supervisedCheck:'Compare counts',exceptions:'Partial results',routine:'Check pause',expansion:'Separate scope',verified:true,scheduled:true,accepted:true};
 const {firstOutcome:p}=assessment(s).report;
 assert.deepEqual([p.verified,p.scheduled,p.accepted,p.prerequisites[0].liveGrant],[false,false,false,false]);
 assert.equal(p.baseline,null);
 const view=engagementView({...config,snapshot:s});
 for(const page of ['discovery','implementation']){
   const response=await view({...req,method:'GET',path:`/engagements/${id}/${page}`});
   assert.equal(response.status,200);
   assert.match(response.body,/Find &#60;unassigned&#62; requests/);
   assert.doesNotMatch(response.body,/<unassigned>/);
 }
 s.sources[0].status='denied';
 assert.equal(assessment(s).report.firstOutcome.status,'evidence_missing');
 s.firstOutcome.workflow='other';
 assert.throws(()=>assessment(s),/invalid_first_workflow/);
});
test('estimate, missing evidence, dependency cycle and unknown effort',()=>{
 assert.equal(assessment(snapshot).report.total,4);
 const s=structuredClone(snapshot);s.sources[0].status='denied';assert.equal(assessment(s).report.total,null);
 s.sources[0].status='observed';s.tasks[0].hours=null;assert.equal(assessment(s).report.total,null);
 s.tasks[0].after=['OD-036'];assert.throws(()=>assessment(s),/dependency/);
});
test('ten templates; acknowledgment nested in T06; no implied signatures',async()=>{
 const pack=agreementPack(id,revision);assert.equal(pack.length,10);assert.match(pack[5].bytes,/T06-A/);
 const r=reviewRoom(config), action={revision,type:'accept',intent:true,code:'T06',digest:pack[5].sha256};
 const sow={...action,code:'T07',digest:pack[6].sha256};
 await assert.rejects(r.simulate(req,sow),/understanding_first/);
 await assert.rejects(r.simulate(req,{...action,revision:'old'}));
 await assert.rejects(r.simulate(req,{...action,intent:false}));
 await assert.rejects(r.simulate(req,{...action,digest:'wrong'}));
 await r.simulate(req,action);await assert.rejects(r.simulate(req,action));
 await assert.rejects(r.simulate(req,{...action,type:'sign'}),/capability_review/);
 await assert.rejects(r.simulate(req,{...action,type:'sign',limitsConfirmed:true}),/understanding/);
 const event=await r.simulate(req,{...action,type:'sign',limitsConfirmed:true,responses:['Scope','Owner','Sponsor','Schedule','Change order']});assert.equal(event.legalEffect,false);
 assert.equal(event.limitsConfirmed,true);
 const accepted=await r.simulate(req,sow);
 assert.equal(accepted.understandingRef,event.hash);
 await r.simulate(req,{...action,type:'revise'});
 await assert.rejects(r.simulate(req,{...sow,type:'sign'}),/understanding_first/);
 await assert.rejects(r.simulate(req,{...action,type:'countersign'}));
});
test('no cross-tenant, unverified, revoked, expired or foreign report',async()=>{
 const r=reviewRoom(config);assert.equal((await r.report(req)).status,200);
 for(const override of [{tenant:'B'},{verified:false},{revoked:true},{expires:1},{engagement:'other'}])await assert.rejects(r.report({...req,fixture:{...req.fixture,...override}}));
});
test('private route, no cache and CSRF rejection',async()=>{
 const view=engagementView(config); const path='/engagements/fixture/agreements';
 const result=await view({...req,path,method:'GET'});assert.equal(result.status,200);assert.match(result.headers['Cache-Control'],/no-store/);assert.match(result.body,/T06-A/);
 assert.equal((await view({...req,path,origin:config.origin})).status,403);
 assert.equal((await view({...req,method:'GET',path:'/engagements/b/agreements'})).status,403);
});
