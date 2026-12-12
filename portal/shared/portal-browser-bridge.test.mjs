import test from'node:test';import assert from'node:assert/strict';import{DatabaseSync}from'node:sqlite';
import{installPortalBrowserBridge}from'./portal-browser-bridge.mjs';
import{createPortalControls,portalControlCatalog}from'./portal-agent-controls.mjs';
import{createPortalSettingsStore}from'../server/portal-settings.mjs';

const defaults={businessName:'Example office',portalName:'Focusa Operators Portal',assistantName:'Office partner',tagline:'Your working day',logo:'/icons/office.svg',locale:'en-US',timeZone:'UTC',accentColor:'#123456',links:[]};
function journal(){const map=new Map();return{map,async get(k){return map.get(k)??null;},async create(k,v){if(map.has(k))return false;map.set(k,structuredClone(v));return true;},async set(k,v){map.set(k,structuredClone(v));},async list({resource,saveScope}){return[...map].filter(([,v])=>v.resource===resource&&v.saveScope===saveScope).map(([key,record])=>({key,record}));}};}
function sdk(t,{actor='operator',id='office-a',hideReceipts=false,denyReads=false}={}){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const store=createPortalSettingsStore({db,installationId:id,owners:['operator'],readers:['viewer'],defaults}),j=journal();let calls=0,posts=0,loseResponse=false;
 const controls=createPortalControls({installationId:id,journal:j,request:async({method,path,body})=>{calls++;if(denyReads)throw Object.assign(Error('Denied'),{status:403,code:'portal_request_rejected'});const u=new URL(path,'https://example.test');if(method==='GET'){const original=u.searchParams.get('requestId');return original?{receipt:hideReceipts?null:store.checkRequest(actor,original)}:store.read(actor);}posts++;const value=store.publish(actor,body.expectedRevision,body.settings,body.requestId);if(loseResponse)throw Error('Response lost after original save');return value;}});
 return{controls,j,store,get calls(){return calls;},get posts(){return posts;},lose(){loseResponse=true;}};
}
const stub=()=>{let calls=0;return{catalog:()=>portalControlCatalog({technicalScope:true}),async execute(command,input,options){calls++;return{state:'read',command,input,aborted:options.signal.aborted};},get calls(){return calls;}};};
const verifyOfficeIdentity=async()=>({installationId:'office-a',actorScope:'a'.repeat(64),writeBound:true});
const install=(window,controls,patch={})=>installPortalBrowserBridge({window,controls,installationId:'office-a',scopeId:'office:/today',actorScope:'a'.repeat(64),verifyIdentity:verifyOfficeIdentity,writePreconditionVerified:true,...patch});

test('typed page bridge works without native WebMCP and exposes only a frozen bounded facade',async()=>{
 const controls=stub(),window={get document(){throw Error('Native WebMCP is not required');},fetch(){throw Error('No bridge discovery or transport');}},h=install(window,controls);
 assert.equal(h.available,true);assert.equal(window.portalOperator,h.bridge);assert.deepEqual(Object.keys(h.bridge),['schema','installationId','catalog','execute']);assert.equal(h.bridge.schema,'portal-operator-bridge.v1');assert.equal(h.bridge.installationId,'office-a');assert(Object.isFrozen(h.bridge));assert(Object.isFrozen(h.bridge.catalog()));assert(Object.isFrozen(h.bridge.catalog()[0].inputSchema));assert.throws(()=>{window.portalOperator={};},TypeError);
 assert(!h.bridge.catalog().some(c=>c.name==='network.read'));assert.equal(controls.calls,0);const r=await h.bridge.execute('settings.read',{});assert.equal(r.state,'read');assert.equal(controls.calls,1);h.dispose();assert.equal(Object.hasOwn(window,'portalOperator'),false);await assert.rejects(h.bridge.execute('settings.read'),e=>e.code==='portal_bridge_scope_ended');
});
test('technical catalog scope cannot invent an SDK capability or change the server identity',async()=>{
 const controls=stub(),window={},h=install(window,controls);await assert.rejects(h.bridge.execute('network.read',{}),e=>e.status===403);assert.equal(controls.calls,0);
 const technical=install(window,controls,{technicalScope:true,scopeId:'technical:/computers'});assert(technical.bridge.catalog().some(c=>c.name==='network.read'));await assert.rejects(h.bridge.execute('network.read',{}),e=>e.code==='portal_bridge_scope_ended');assert.equal((await technical.bridge.execute('network.read',{})).command,'network.read');technical.dispose();
 const ordinary={...stub(),catalog:()=>portalControlCatalog()},limited=install({},ordinary,{technicalScope:true});assert(!limited.bridge.catalog().some(c=>c.name==='network.read'));limited.dispose();
});
test('matching installs share one instance with exact lease cleanup; stale disposal cannot remove a new scope',async()=>{
 const window={},controls=stub(),a=new AbortController(),b=new AbortController(),first=install(window,controls,{signal:a.signal}),second=install(window,controls,{signal:b.signal});assert.equal(first.bridge,second.bridge);a.abort();assert.equal(window.portalOperator,second.bridge);assert.equal((await second.bridge.execute('settings.read')).state,'read');
 const next=install(window,controls,{scopeId:'office:/work'});assert.notEqual(next.bridge,first.bridge);assert.throws(()=>first.bridge.catalog(),e=>e.code==='portal_bridge_scope_ended');b.abort();first.dispose();second.dispose();assert.equal(window.portalOperator,next.bridge);next.dispose();assert.equal(Object.hasOwn(window,'portalOperator'),false);
});
test('foreign globals are neither read nor overwritten, and later unrelated properties survive old cleanup',()=>{
 const controls=stub(),foreign={};let read=false;Object.defineProperty(foreign,'portalOperator',{get(){read=true;throw Error('Do not read another owner');},configurable:false});assert.equal(install(foreign,controls).available,false);assert.equal(read,false);
 const window={},h=install(window,controls);Object.defineProperty(window,'portalOperator',{value:'unrelated',configurable:true});h.dispose();assert.equal(window.portalOperator,'unrelated');
 const sealed=Object.preventExtensions({});assert.equal(install(sealed,controls).available,false);
});
test('already-ended signals and malformed binding/options never invoke an API or expose selectors',async()=>{
 const controls=stub(),window={},cancel=new AbortController();cancel.abort();assert.equal(install(window,controls,{signal:cancel.signal}).available,false);assert.equal(Object.hasOwn(window,'portalOperator'),false);assert.equal(controls.calls,0);
 for(const patch of[{installationId:'wrong id'},{scopeId:''},{controls:{}},{technicalScope:'yes'},{signal:{}}])assert.throws(()=>install(window,controls,patch),e=>e.code==='portal_bridge_invalid_binding');
 const h=install(window,controls);for(const [command,options]of[['http.request',{}],['settings.read',{actor:'owner'}],['settings.read',{installationId:'office-b'}],['settings.read',{technicalScope:true}]])await assert.rejects(h.bridge.execute(command,{},options));assert.equal(controls.calls,0);
 const signal=new AbortController();signal.abort();await assert.rejects(h.bridge.execute('settings.read',{}, {signal:signal.signal}),e=>e.code==='portal_bridge_request_aborted');assert.equal(controls.calls,0);h.dispose();
});
test('real SDK rejects forged actor/account/transport fields before any request and keeps viewer authority',async t=>{
 const f=sdk(t),h=install({},f.controls);for(const input of[{actor:'owner'},{account:'other'},{installationId:'office-b'},{url:'https://foreign.test'}])await assert.rejects(h.bridge.execute('settings.read',input),e=>e.code==='invalid_control_input');assert.equal(f.calls,0);h.dispose();
 const viewer=sdk(t,{actor:'viewer'}),v=install({},viewer.controls);assert.equal((await v.bridge.execute('settings.read')).result.canEdit,false);await assert.rejects(v.bridge.execute('settings.branding.patch',{expectedRevision:0,requestId:'viewer-original',patch:{businessName:'Forbidden'}}),e=>e.status===403);assert.equal(viewer.posts,0);v.dispose();
 const denied=sdk(t,{denyReads:true}),d=install({},denied.controls);await assert.rejects(d.bridge.execute('settings.read'),e=>e.status===403);d.dispose();
});
test('inputs are captured as plain data without accessors or later caller mutation',async()=>{
 let unblock,received;const waiting=new Promise(resolve=>unblock=resolve),controls={catalog:()=>portalControlCatalog(),async execute(_name,input){await waiting;received=input;return{state:'read'};}},h=install({},controls),input={expectedRevision:0,requestId:'original',patch:{businessName:'Original'}};
 const call=h.bridge.execute('settings.branding.patch',input);input.patch.businessName='Changed later';unblock();await call;assert.equal(received.patch.businessName,'Original');
 let accessed=false;const forged={};Object.defineProperty(forged,'actor',{enumerable:true,get(){accessed=true;return'owner';}});await assert.rejects(h.bridge.execute('settings.read',forged),e=>e.code==='portal_bridge_invalid_input');assert.equal(accessed,false);const array=[];Object.defineProperty(array,'0',{enumerable:true,get(){accessed=true;return'owner';}});await assert.rejects(h.bridge.execute('settings.read',array),e=>e.code==='portal_bridge_invalid_input');assert.equal(accessed,false);h.dispose();
});
test('replacement/abort cancels forwarding and suppresses stale private results without replay or cancellation claims',async()=>{
 let started,release,forwardedSignal;const began=new Promise(r=>started=r),controls={catalog:()=>portalControlCatalog(),async execute(_name,_input,{signal}){forwardedSignal=signal;started();return new Promise(resolve=>{release=()=>resolve({state:'uncertain',result:{installationId:'office-a',private:'old scope'}});});}},window={},old=install(window,controls),pending=old.bridge.execute('settings.read');await began;
 const next=install(window,stub(),{installationId:'office-b',scopeId:'office:/today'});assert(forwardedSignal.aborted);release();await assert.rejects(pending,e=>e.code==='portal_bridge_scope_ended');assert.equal(window.portalOperator.installationId,'office-b');old.dispose();assert.equal(window.portalOperator,next.bridge);next.dispose();
});
test('returned explicit foreign scope is rejected, not relabeled as this installation',async()=>{
 const h=install({}, {catalog:()=>portalControlCatalog(),execute:async()=>({state:'read',result:{installationId:'office-b'}})});await assert.rejects(h.bridge.execute('board.read'),e=>e.code==='portal_bridge_scope_mismatch');h.dispose();
});
test('exact SDK original-intent receipt semantics survive the facade, including lost responses and uncertainty fencing',async t=>{
 const f=sdk(t),window={},h=install(window,f.controls);f.lose();const input={expectedRevision:0,requestId:'brand-original',patch:{businessName:'Approved change'}};const result=await h.bridge.execute('settings.branding.patch',input);assert.equal(result.state,'confirmed');assert.equal(f.posts,1);assert.equal((await h.bridge.execute('settings.branding.patch',input)).state,'confirmed');assert.equal(f.posts,1);await assert.rejects(h.bridge.execute('settings.branding.patch',{...input,patch:{businessName:'Different intent'}}),e=>e.code==='original_intent_conflict');assert.equal(f.posts,1);h.dispose();
 const uncertain=sdk(t,{hideReceipts:true}),u=install({},uncertain.controls);const original={expectedRevision:0,requestId:'unconfirmed',patch:{businessName:'Original saved request'}};assert.equal((await u.bridge.execute('settings.branding.patch',original)).state,'uncertain');assert.equal(uncertain.posts,1);const fenced=await u.bridge.execute('settings.branding.patch',{expectedRevision:1,requestId:'not-a-recovery',patch:{businessName:'Must not replay'}});assert.equal(fenced.state,'uncertain');assert.equal(fenced.blockedNewRequestId,'not-a-recovery');assert.equal(uncertain.posts,1);assert.equal([...uncertain.j.map.values()][0].input.requestId,'unconfirmed');u.dispose();
});

test('before-forward actor proof blocks writes and invalidates every held facade on same-installation drift',async()=>{
 let actor='a'.repeat(64),forwarded=0;const window={},controls={catalog:()=>portalControlCatalog(),execute:async()=>{forwarded++;return{state:'read',resource:'settings',result:{saveScope:'c'.repeat(64)}};}},h=install(window,controls,{verifyIdentity:async()=>({installationId:'office-a',actorScope:actor})});const held=h.bridge;
 await held.execute('settings.read');actor='b'.repeat(64);await assert.rejects(held.execute('settings.branding.patch',{expectedRevision:0,requestId:'original',patch:{businessName:'No forwarding'}}),e=>e.code==='portal_bridge_scope_mismatch');assert.equal(forwarded,1);assert.equal(window.portalOperator,undefined);await assert.rejects(held.execute('settings.read'),e=>e.code==='portal_bridge_scope_ended');
});
test('resource scopes remain independent and changed scope closes the held bridge without relabeling data',async()=>{
 let changed=false;const h=install({}, {catalog:()=>portalControlCatalog(),execute:async command=>({state:'read',resource:command.split('.')[0],result:{installationId:'office-a',saveScope:command.startsWith('board')?'d'.repeat(24):command.startsWith('predictions')?'e'.repeat(64):(changed?'f':'c').repeat(64)}})});
 await h.bridge.execute('board.read');await h.bridge.execute('predictions.read');await h.bridge.execute('records.read');changed=true;await assert.rejects(h.bridge.execute('records.read'),e=>e.code==='portal_bridge_scope_mismatch');await assert.rejects(h.bridge.execute('board.read'),e=>e.code==='portal_bridge_scope_ended');
});
test('unknown identity never enables a write and denied identity invalidates held references before forwarding',async()=>{
 const controls=stub(),unproved=install({},controls,{actorScope:null,verifyIdentity:null});await unproved.bridge.execute('settings.read');await assert.rejects(unproved.bridge.execute('settings.branding.patch',{expectedRevision:0,requestId:'original',patch:{businessName:'Not admitted'}}),e=>e.code==='portal_bridge_identity_unverified');assert.equal(controls.calls,1);unproved.dispose();
 const denied=install({},controls,{verifyIdentity:async()=>{throw Object.assign(Error('Denied'),{status:403});}});await assert.rejects(denied.bridge.execute('settings.read'),e=>e.code==='portal_bridge_scope_ended');assert.equal(controls.calls,1);assert.throws(()=>denied.bridge.catalog(),e=>e.code==='portal_bridge_scope_ended');
});
