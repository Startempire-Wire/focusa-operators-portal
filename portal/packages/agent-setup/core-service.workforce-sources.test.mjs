import test from'node:test';import assert from'node:assert/strict';import{mkdtempSync,readFileSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{randomBytes}from'node:crypto';
import{initialize}from'./portal-setup.mjs';import{startCoreService}from'./core-service.mjs';
const base=JSON.parse(readFileSync(new URL('./examples/general-services.json',import.meta.url),'utf8'));
test('portable neutral core exposes only explicitly supplied worker sources across two installations and an empty office',async()=>{
 const root=mkdtempSync(join(tmpdir(),'portable-worker-source-')),cores=[];let deniedReads=0;
 try{for(const id of['office-one','office-two','office-empty']){
  const manifest={...structuredClone(base),installationId:id,hostname:id+'.example.test',access:{ownerActors:[id+'-owner'],viewerActors:[]}},bundleDirectory=join(root,id+'-bundle');initialize(manifest,bundleDirectory);
  const secret=randomBytes(48).toString('hex'),origin='https://'+manifest.hostname;
  const source=id==='office-empty'?null:async c=>{deniedReads++;return{schema:'portal-worker-activity.v1',installationId:c.installationId,saveScope:c.saveScope,state:'current',checkedAt:'2026-11-30T20:30:00Z',workers:[{id:id+'-native-worker',name:'Assigned specialist',kind:'sub-agent',parentId:null,status:'running',task:'Prepare the approved work',observedAt:'2026-11-30T20:30:00Z',sourceLabel:'Installation-bound execution metadata'}],sourceLabel:'Connected execution metadata',coverage:'No prompts or source records.'};};
  const core=await startCoreService({bundleDirectory,stateRoot:join(root,id+'-state'),origin,bridgeSecret:secret,workforceDispatch:async()=>[],workforceSupplementalActivityReader:source});cores.push(core);
  const call=actor=>fetch('http://127.0.0.1:'+core.port+'/api/chat/workforce?operation=catalog',{headers:{'x-portal-bridge-secret':secret,'x-portal-actor':actor},signal:AbortSignal.timeout(4000)});
  const before=deniedReads;assert.equal((await call('foreign')).status,403);assert.equal(deniedReads,before);
  const response=await call(id+'-owner');assert.equal(response.status,200);const value=await response.json();assert.deepEqual(value.assignments,[]);
  if(source){assert.equal(value.workspaces.length,1);assert.equal(value.workspaces[0].id,'activity:'+id+'-native-worker');assert.equal(value.workspaces[0].assignment,null);}else assert.equal(value.workspaces,undefined);
 }}finally{for(const c of cores)await c.close();rmSync(root,{recursive:true,force:true});}
});
