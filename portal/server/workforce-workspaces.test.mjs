import test from'node:test';import assert from'node:assert/strict';
import{projectWorkforceWorkspaces}from'./workforce-workspaces.mjs';
import{unavailableWorkerActivity}from'../shared/worker-activity.mjs';
const id='fixture-office',scope='a'.repeat(64),at='2026-11-30T20:30:00Z';
const activity=()=>({...unavailableWorkerActivity(id,scope),state:'current',checkedAt:at,workers:[{id:'native-child',name:'Client register worker',kind:'sub-agent',parentId:null,status:'running',task:'Create the review sheet',observedAt:at,sourceLabel:'Native turn metadata'}]});
test('source workers are visible without pretending to be dispatched assignments',()=>{const old={originActor:'owner',requestId:'original-assignment',templateId:'RES-01',task:'Existing research',state:'running'},rows=projectWorkforceWorkspaces([old],[{id:'RES-01',name:'Research'}],activity(),id,scope);assert.equal(rows.length,2);assert.equal(rows[0].assignment,old);assert.equal(rows[1].assignment,null);assert.equal(rows[1].id,'activity:native-child');assert.equal(rows[1].kind,'sub-agent');});
test('foreign source activity fails closed',()=>{const a=activity();a.saveScope='b'.repeat(64);assert.throws(()=>projectWorkforceWorkspaces([],[],a,id,scope));});
