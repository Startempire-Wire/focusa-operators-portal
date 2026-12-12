import test from 'node:test';import assert from 'node:assert/strict';
import {assertWorkerActivity,unavailableWorkerActivity} from '../shared/worker-activity.mjs';
import {createBusinessRecordsReader} from '../server/business-records-view.mjs';
import {createPortalControls} from '../shared/portal-agent-controls.mjs';
const id='fixture-clinic',scope='a'.repeat(64),at='2026-11-28T19:00:00Z';
const activity=(installationId=id,saveScope=scope)=>({...unavailableWorkerActivity(installationId,saveScope),state:'current',checkedAt:at,workers:[{id:'delivery',name:'Delivery worker',kind:'automation-worker',parentId:null,status:'running',task:'Build the assigned website',observedAt:at,sourceLabel:'Approved worker status'}]});
const view=()=>({available:true,current:true,coverage:'Fixture only',work:[],documents:[],upcoming:[],office:{items:[],sources:[]}});
test('worker activity rejects foreign scope, arbitrary source fields, misleading business completion, and broken hierarchy',()=>{
 assert.equal(assertWorkerActivity(activity(),id,scope).workers[0].status,'running');
 for(const mutate of [v=>v.token='secret',v=>v.installationId='foreign',v=>v.saveScope='b'.repeat(64),v=>v.workers[0].token='secret',v=>v.workers[0].status='business-complete',v=>v.workers[0].parentId='unknown',v=>v.state='unavailable',v=>v.checkedAt='yesterday']){const v=activity();mutate(v);assert.throws(()=>assertWorkerActivity(v,id,scope));}
});
test('business activity sources run only after actor authorization and are scoped by the server',async()=>{
 let calls=0;const reader=createBusinessRecordsReader({installationId:id,canRead:a=>a==='owner',read:()=>view(),readActivity:context=>{calls++;return activity(context.installationId,context.saveScope);}});
 await assert.rejects(reader.read('foreign'),e=>e.status===403);assert.equal(calls,0);
 const v=await reader.read('owner');assert.equal(calls,1);assert.equal(v.activity.saveScope,v.saveScope);assert.equal(v.activity.workers[0].status,'running');
 const control=createPortalControls({installationId:id,request:async()=>v});
 assert.deepEqual((await control.execute('business.portfolio.read',{})).result.activity,v.activity);
});
test('a source failure cannot break existing business records or leak unverified activity',async()=>{
 for(const readActivity of [()=>{throw Error('source unavailable');},()=>activity('foreign')]){
 const reader=createBusinessRecordsReader({installationId:id,canRead:()=>true,read:()=>view(),readActivity});const v=await reader.read('owner');assert.equal(v.available,true);assert.equal(v.activity.state,'unavailable');assert.deepEqual(v.activity.workers,[]);
 }
});
