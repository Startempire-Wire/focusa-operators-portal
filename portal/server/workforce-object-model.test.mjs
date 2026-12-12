import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkforceService,createWorkforceService} from './workforce-service.mjs';
import {WorkforceResourceReader,createWorkforceResourceReader} from './workforce-resources.mjs';
import {NativeCodexActivityReader} from './native-codex-worker-source.mjs';
import {NativeWorkforceAdapter,FocusaNativeTransport} from './native-workforce-adapter.mjs';
import {WorkerSessionControls,createWorkerSessionControls} from './worker-session-controls.mjs';
import {VerifiedNativeOwnerClient,NativeBusinessBootstrap} from './native-business-bootstrap.mjs';
import {NativeWorkforceDiagnostics} from './native-workforce-diagnostics.mjs';

const time=Date.parse('2026-12-12T20:00:00Z');
const resources={state:'current',checkedAt:new Date(time).toISOString(),cpu:{usagePercent:20,cores:2},memory:{usedBytes:1024,totalBytes:2048,availableBytes:1024},disk:{usedBytes:1024,totalBytes:2048},workers:{active:0,limit:2,available:2},admission:{allowed:true,reason:'Capacity is available.'}};

test('object-owned workforce services isolate the same original reference across installations and deny before owner reads',async()=>{
 const calls=[];
 const make=installationId=>new WorkforceService({installationId,canAssign:actor=>actor==='owner',readResources:async()=>resources,dispatch:async input=>{calls.push(input);return input.operation==='list'?[]:null;}});
 const a=make('fixture-alpha'),b=make('fixture-beta');
 assert(createWorkforceService({installationId:'fixture-other',canAssign:()=>false,dispatch:async()=>null}) instanceof WorkforceService);
 await assert.rejects(a.execute('foreign',{operation:'catalog'}),e=>e.status===403);
 assert.equal(calls.length,0);
 const first=await a.execute('owner',{operation:'assignment',requestId:'same-original-reference'});
 const second=await b.execute('owner',{operation:'assignment',requestId:'same-original-reference'});
 assert.notEqual(first.saveScope,second.saveScope);
 assert.equal(first.installationId,'fixture-alpha');assert.equal(second.installationId,'fixture-beta');
 assert.deepEqual(calls.map(c=>c.installationId),['fixture-alpha','fixture-beta']);
});

test('resource instances own independent sampling, cached results and inflight reads',async()=>{
 const make=(diskPath,idle)=>{let reads=0;const reader=new WorkforceResourceReader({diskPath,now:()=>time,sampleMs:1,cacheMs:1000,wait:async()=>{},memoryReserveBytes:1,diskReserveBytes:1,readCapacity:async()=>({active:0,limit:1,available:1}),readNative:()=>({cpu:{total:++reads*100,idle:reads*idle,at:reads*10,cores:2,cgroupUsage:null},memory:{usedBytes:20,totalBytes:100,availableBytes:80},disk:{usedBytes:20,totalBytes:100,availableBytes:80}})});return{reader,reads:()=>reads};};
 const a=make('/fixture/alpha',90),b=make('/fixture/beta',30);
 const [one,same]=await Promise.all([a.reader.read(),a.reader.read()]);
 assert.equal(one,same);assert.equal(a.reads(),2);assert.equal(b.reads(),0);
 const other=await b.reader.read();assert.equal(b.reads(),2);
 assert.notEqual(one.cpu.usagePercent,other.cpu.usagePercent);
 assert.equal(await a.reader.read(),one);assert.equal(a.reads(),2);
 assert.equal(typeof createWorkforceResourceReader({diskPath:'/fixture/unused',readCapacity:async()=>null}),'function');
});

test('native execution adapters keep original uncertain attempts isolated and never re-create on replay',async()=>{
 let creates=0;
 const make=root=>{let attempt=null;return new NativeWorkforceAdapter({resolveBinding:async()=>({authorized:true,scope:{project_root:root,continuity_id:'fixture-main'},config:{},bundles:[],allowedCapabilities:[]}),readAttempt:async()=>attempt,writeAttempt:async(_intent,value)=>{attempt=value;},transport:async input=>{if(input.path.endsWith('/preflight'))return{httpStatus:200,body:{ok:true,canonical:true}};creates++;throw Error('lost response');}});};
 const a=make('/fixture/alpha'),b=make('/fixture/beta'),request={actor:'owner',intent:{requestId:'same-original-reference'}};
 assert.equal((await a.start(request)).state,'uncertain');
 assert.equal((await a.start(request)).reconciliationRequired,true);
 assert.equal(creates,1);
 assert.equal((await b.start(request)).state,'uncertain');assert.equal(creates,2);
});

test('worker control objects retain each original directory and uncertain steering cannot be resent',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'portable-workforce-objects-'));
 try{
  const a=new WorkerSessionControls({directory:join(dir,'a')}),b=createWorkerSessionControls({directory:join(dir,'b')});
  assert(b instanceof WorkerSessionControls);
  a.submit({controlRequestId:'same-control-reference',text:'Review the existing draft.',running:true});
  assert.equal(b.list().length,0);
  let calls=0;const session={steer:async()=>{calls++;throw Error('lost result');}};
  await a.drain(session);await a.drain(session);
  assert.equal(calls,1);assert.equal(a.list()[0].state,'uncertain');
  b.submit({controlRequestId:'same-control-reference',text:'A separate assignment.',running:false});
  assert.equal(b.list()[0].state,'rejected');assert.equal(a.list()[0].text,'Review the existing draft.');
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('native object readers fail closed when unbound and transports reject non-owned destinations before any request',async()=>{
 const reader=new NativeCodexActivityReader();const value=reader.read({actor:'owner',installationId:'fixture-office',saveScope:'a'.repeat(64)});
 assert.equal(value.state,'unavailable');assert.deepEqual(value.workers,[]);
 let calls=0;const transport=new FocusaNativeTransport({origin:'http://127.0.0.1:9876',fetchImpl:async()=>{calls++;throw Error('must not run');}});
 await assert.rejects(transport.request({path:'/v1/arbitrary/operation'}));assert.equal(calls,0);
 assert.throws(()=>new FocusaNativeTransport({origin:'https://foreign.example'}));
 const owner=new VerifiedNativeOwnerClient({transport:async()=>({httpStatus:403,body:{failure_class:'scope_denied',secret:'must not return'}})});
 await assert.rejects(owner.request({path:'/v1/context/sources'}),e=>e.code==='scope_denied'&&!e.message.includes('must not return'));
 const bootstrap=new NativeBusinessBootstrap({requestNative:async()=>({})});
 await assert.rejects(bootstrap.issueAttachment({projectRoot:'/fixture',continuityId:'main'}),/issuer/);
 const diagnostics=new NativeWorkforceDiagnostics({scope:{projectRoot:'/fixture',continuityId:'main',workingSubpathId:'primary'},requestFocusa:async()=>{throw Error('must not inspect runtime for an unresolved worker');}});
 assert.equal((await diagnostics.read({requestId:'original-worker-reference'})).coverage.workerVerified,false);
});

import {NativeSessionConfigBuilder,boundedNativeSessionConfig,LEGACY_BOUNDED_NATIVE_SESSION_POLICY} from './native-session-config.mjs';
import {legacyGroundNativeBusinessRole,LEGACY_NATIVE_BUSINESS_REVIEWER} from './native-business-bootstrap.mjs';

test('two explicit native model/resource policies cannot leak and portable configuration has no implicit default',()=>{
 const policy=(name,seconds)=>({model:{provider:'fixture-oauth-provider',model:name,authProfileRef:'approved-'+name},resources:{maxWallClockSeconds:seconds,maxOutputBytes:4096,maxTokens:4000,maxTurns:2}});
 const original=policy('alpha',30),a=new NativeSessionConfigBuilder({policy:original}),b=new NativeSessionConfigBuilder({policy:policy('beta',45)});
 original.model.model='mutated';original.resources.maxTokens=999999;
 const input={projectRoot:'/fixture/alpha',continuityId:'main',roleProfileRef:'approved-role',mission:'Prepare a draft',displayName:'Assigned worker',actor:'owner'};
 const av=a.build(input).config,bv=b.build({...input,projectRoot:'/fixture/beta'}).config;
 assert.equal(av.model.model,'alpha');assert.equal(av.model.auth_profile_ref,'approved-alpha');assert.equal(av.resources.max_tokens,4000);assert.equal(av.resources.max_wall_clock_seconds,30);
 assert.equal(bv.model.model,'beta');assert.equal(bv.model.auth_profile_ref,'approved-beta');assert.equal(bv.resources.max_wall_clock_seconds,45);
 assert.equal(av.identity.project_root,'/fixture/alpha');assert.equal(bv.identity.project_root,'/fixture/beta');
 for(const v of [av,bv]){assert.equal(v.model.selection_policy,'exact');assert.equal(v.model.fallback_policy,'disabled');assert.deepEqual(v.model.allowed_fallbacks,[]);assert.equal(v.governance.destructive_actions_allowed,false);assert.equal(v.workspace.strategy,'read_only_shared');}
 assert.throws(()=>new NativeSessionConfigBuilder(),/Explicit native model/);
 const legacy=boundedNativeSessionConfig(input).config;
 assert.equal(legacy.model.model,LEGACY_BOUNDED_NATIVE_SESSION_POLICY.model.model);
 assert.equal(legacy.resources.max_tokens,LEGACY_BOUNDED_NATIVE_SESSION_POLICY.resources.maxTokens);
});

test('native role service requires an explicit reviewer; two reviewers never inherit the legacy principal',async()=>{
 const seed={attachment:{attachment_id:'fixture-attachment',workstream:{root_scope:{root_path:'/fixture'},continuity_id:'main'}},template:{id:'fixture-role',contextRequired:true,contextKinds:['operations'],name:'Assigned role',description:'Prepare a bounded review',responsibilities:[],taskPackRefs:[],boundary:'No external effects',output:'A review draft',acceptanceCriteria:[]},context:{id:'fixture-context',name:'Admitted information',kind:'operations',sourceContext:{sources:[{path:'fixture.md',text:'Neutral source',observedAt:'2026-12-12T20:00:00Z'}]}},task:'Review the admitted information',requestId:'original-role-reference',originActor:'owner'};
 const seen=[];
 const requestNative=async q=>{
  if(q.path.startsWith('/v1/context/sources?'))return{canonical:true,sources:[],state_version:1};
  if(q.path==='/v1/context/sources/commit')return{canonical:true,source:{source_id:'fixture-source'}};
  if(q.path.startsWith('/v1/roles/profiles?'))return{profiles:[],state_version:2};
  if(q.path==='/v1/roles/profiles/draft')return{canonical:true,profile:{role_profile_id:'fixture-role',revision:1},state_version:3};
  if(q.path==='/v1/roles/profiles/review'){seen.push(q.body.reviewed_by);return{canonical:true,profile:{status:'approved',role_profile_id:'fixture-role',revision:1}};}
  throw Error('Unexpected native fixture operation');
 };
 let unexpected=0;
 await assert.rejects(new NativeBusinessBootstrap({requestNative:async()=>{unexpected++;}}).groundRole(seed),/explicit source-owned reviewer/);
 assert.equal(unexpected,0);
 await new NativeBusinessBootstrap({requestNative,reviewerRef:'reviewer-alpha'}).groundRole(seed);
 await new NativeBusinessBootstrap({requestNative,reviewerRef:'reviewer-beta'}).groundRole(seed);
 assert.deepEqual(seen,['reviewer-alpha for originating owner','reviewer-beta for originating owner']);
 await legacyGroundNativeBusinessRole({...seed,requestNative});
 assert.equal(seen[2],LEGACY_NATIVE_BUSINESS_REVIEWER+' for originating owner');
});
