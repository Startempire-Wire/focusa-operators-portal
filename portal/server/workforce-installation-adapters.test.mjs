import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {WorkforceInstallationScope,WorkforceContextPreparationAdapter,ApprovedWorkTargetsAdapter,ConnectedWorkerActivityAdapter,RecordedBusinessEvidenceAdapter,WorkforceReadinessAdapter,SelectedWorkerDiagnosticsAdapter,NativeBusinessWorkerPreparationAdapter,PreparedNativeBusinessWorker,ProtectedNativeActivityAdapter,WorkforceCapacityAdapter,WorkforceDiagnosticsAdapter} from './workforce-installation-adapters.mjs';
import {unavailableWorkerActivity} from '../shared/worker-activity.mjs';
const now=Date.parse('2026-12-12T21:00:00Z'),at=new Date(now).toISOString(),scopeHash='a'.repeat(64),digest=value=>createHash('sha256').update(value).digest('hex');
const context=name=>({actor:'operator-'+name,installationId:'office-'+name,saveScope:scopeHash});
const authorization=name=>new WorkforceInstallationScope({installationId:'office-'+name,authorize:({actor})=>actor==='operator-'+name});

function contextFixture(name,change={}){
 const scope=authorization(name),program={id:'program-'+name,name:'Approved preparation '+name,output:'Review the source-backed next steps',business:'Organization '+name,kind:'client-service',template_refs:[{profile_id:'ROLE-'+name}],business_context_ref:'business://'+name};
 const raw=JSON.stringify({owner_ref:'owner://'+name,programs:[program]});
 const source={snapshot:{schema:'fixture.preparation.v1',owner_ref:'owner://'+name,program_id:program.id,business:program.business,business_completion_verified:false,checked_at:at,fresh_until:new Date(now+60000).toISOString(),items:[{program_id:program.id,business:program.business,state:'prepared_for_verification',outcome:{business_completion_verified:false},title:'Review contact person@example.org',work_type:'source-review',source:{provider:'document',observed_at:at},source_facts:{verified:false},checklist:['Check original dates']}]},receipt:{program_id:program.id,status:'prepared',published:true,source_reads:'verified-current-provider-reads',external_effects:0}};
 let reads=0;
 const adapter=new WorkforceContextPreparationAdapter({scope,ownerRef:'owner://'+name,contracts:{manifestSchema:'fixture.manifest.v1',preparationSchema:'fixture.preparation.v1'},executionHost:'approved-cloud',sourceFactKeys:['verified'],readRegistry:async()=>{reads++;return raw;},readManifest:async()=>({schema:'fixture.manifest.v1',config_sha256:digest(raw),qualified:true,programs:[{program_id:program.id,admission_status:'admitted',execution_host:'approved-cloud',business:program.business}]}),qualifyManifest:manifest=>manifest.qualified===true,templateReferenceId:ref=>ref.profile_id,admitPrograms:config=>config.programs,readJobDeclarations:async({declarationKey})=>[{id:'native-job-'+name,enabled:true,declarationKey}],declarationKey:program=>'routine:'+program.id,readPreparation:async()=>source,sourceReferences:()=>({programRef:'program://'+name,sourceRefs:['source://'+name]}),now:()=>now,...change});
 return{adapter,source,program,reads:()=>reads,scope};
}

test('two source-qualified preparation installations retain references, privacy and stale dates without ownership inference',async()=>{
 const a=contextFixture('alpha'),b=contextFixture('beta');
 const av=await a.adapter.resolve({...context('alpha'),contextId:a.program.id,templateId:'ROLE-alpha'}),bv=await b.adapter.resolve({...context('beta'),contextId:b.program.id,templateId:'ROLE-beta'});
 assert.equal(av.ownerRef,'owner://alpha');assert.equal(bv.ownerRef,'owner://beta');assert.equal(av.businessContextRef,'business://alpha');assert.equal(av.relationship,'admitted-operating-context-not-legal-ownership');
 assert(!av.sourceContext.sources[0].text.includes('person@example.org'));assert.equal(JSON.parse(av.sourceContext.sources[0].text).notes[0].businessCompletionVerified,false);
 a.source.snapshot.fresh_until=at;
 const stale=await a.adapter.resolve({...context('alpha'),contextId:a.program.id,templateId:'ROLE-alpha'});
 assert.equal(stale.state,'stale');assert.equal(stale.observedAt,at);assert(stale.coverage.includes('Out of date'));
 await assert.rejects(a.adapter.read(context('beta')),error=>error.status===403);
 await assert.rejects(a.adapter.resolve({...context('alpha'),contextId:a.program.id,templateId:'FOREIGN'}),error=>error.status===403);
});

test('denied actors never read preparations and foreign/mismatched source receipts do not enter contexts',async()=>{
 const a=contextFixture('deny');await assert.rejects(a.adapter.read({...context('deny'),actor:'foreign'}),error=>error.status===403);assert.equal(a.reads(),0);
 a.source.snapshot.business='Foreign organization';assert.deepEqual(await a.adapter.read(context('deny')),[]);
 const invalid=contextFixture('hash',{readManifest:async()=>({schema:'fixture.manifest.v1',config_sha256:'wrong'})});await assert.rejects(invalid.adapter.read(context('hash')),/do not agree/);
});

test('approved targets use the bound catalogue and verified source metadata, never URLs in task prose',async()=>{
 let reads=0;const targets=new ApprovedWorkTargetsAdapter({scope:authorization('alpha'),bindings:[{sourceKind:'delivery',role:'primary',targets:[{id:'public-app',label:'Public application',url:'https://alpha.example.org/',visibility:'public',kind:'website',description:'Approved client application'}],workDescription:'Improve and verify the approved application.'}],readProof:async()=>{reads++;return{installationId:'office-alpha',observedAt:at,sourceRef:'spec://alpha@reviewed',verified:true,targets:[{url:'https://foreign.example.org/'}]};},verifyProof:proof=>proof.verified===true,now:()=>now});
 const result=await targets.read({...context('alpha'),sourceKind:'delivery',role:'primary',task:'Open https://unapproved.example.org/'});
 assert.equal(result.targets[0].url,'https://alpha.example.org/');assert.equal(result.targets[0].observedAt,at);
 await assert.rejects(targets.read({...context('alpha'),actor:'foreign',sourceKind:'delivery',role:'primary'}));assert.equal(reads,1);
 const foreign=new ApprovedWorkTargetsAdapter({scope:authorization('alpha'),bindings:[{sourceKind:'delivery',role:'primary',targets:[]}],readProof:async()=>({installationId:'office-beta',observedAt:at,sourceRef:'spec://beta',verified:true}),verifyProof:()=>true,now:()=>now});
 assert.deepEqual((await foreign.read({...context('alpha'),sourceKind:'delivery',role:'primary'})).targets,[]);
});

function activityFixture(name,{stale=false,foreignJob=false}={}){
 const c=context(name),intent={schema:'portal-worker-original-intent.v1',installationId:c.installationId,actor:c.actor,dispatchOwner:c.actor,requestId:'original-reference',dispatchRequestId:'dispatch-reference',task:'Review the existing draft',submittedAt:at};
 const id=digest(intent.dispatchOwner+'\0'+intent.dispatchRequestId).slice(0,32);let reads=0;
 return{adapter:new ConnectedWorkerActivityAdapter({scope:authorization(name),executionHost:'approved-cloud',dispatchOwners:{[c.actor]:c.actor},now:()=>now,readIntents:async()=>{reads++;return[intent,{...intent,installationId:'foreign-office'}];},readManifest:async()=>({id,owner:intent.dispatchOwner,requestId:intent.dispatchRequestId,executionHost:'approved-cloud'}),readJob:async()=>({id:foreignJob?'foreign':id,request:{owner:intent.dispatchOwner,requestId:intent.dispatchRequestId},state:'running',updatedAt:new Date(now-(stale?600000:0)).toISOString()}),automationSources:[{id:'delivery',name:'Delivery worker',task:'Improve the approved client experience',roles:['primary'],sourceKind:'delivery',readLease:async()=>({installationId:c.installationId,active:{status:'running',worker:'primary',startedAt:now/1000}})}]}),reads:()=>reads};
}

test('composed execution sources preserve exact assignments and stale progress becomes unknown',async()=>{
 const a=activityFixture('alpha',{stale:true}),b=activityFixture('beta'),av=await a.adapter.read(context('alpha')),bv=await b.adapter.read(context('beta'));
 assert.equal(av.workers.length,2);assert.equal(av.workers.find(worker=>worker.kind==='sub-agent').status,'unknown');assert.equal(av.state,'partial');assert.equal(bv.workers.find(worker=>worker.kind==='sub-agent').status,'running');
 assert.notEqual(av.workers.find(worker=>worker.kind==='sub-agent').id,bv.workers.find(worker=>worker.kind==='sub-agent').id);
 await assert.rejects(a.adapter.read({...context('alpha'),actor:'foreign'}));assert.equal(a.reads(),1);
 const foreign=activityFixture('foreign',{foreignJob:true});assert.equal((await foreign.adapter.read(context('foreign'))).workers.filter(worker=>worker.kind==='sub-agent').length,0);
});

test('recorded evidence retains source dates, source scope and recorded-only qualifications',async()=>{
 const reads=[];const make=name=>new RecordedBusinessEvidenceAdapter({scope:authorization(name),now:()=>now,planBinding:{projectRoot:'/fixture/'+name,continuityId:'main',title:'Approved plan'},contextBinding:{id:'business-'+name,name:'Organization '+name,summary:'Connected delivery work'},readReceipts:async()=>[{id:'receipt-'+name,installationId:'office-'+name,value:{checked_at:at,frontier_selection:'Review source coverage',remaining_exit:'Verify the intended result',live_readback:'A worker recorded a release check'}},{id:'foreign-receipt',installationId:'foreign',value:{checked_at:at,live_readback:'Foreign private result'}}],readEvents:async()=>[{installationId:'office-'+name,recorded_at:at,kind:'increment_shipped',status:'shipped',evidence:{increment:'Recorded improvement'}}],verifySource:()=>true,readNativePlan:async()=>{reads.push(name);return{canonical:true,project_root:'/fixture/'+name,continuity_id:'main',workpoint:{continuity_id:'main',workpoint_id:'plan-'+name,updated_at:at,next_slice:'Inspect the requested surface',action_intent:{verification_hooks:['Read the saved outcome']}}};}});
 const av=await make('alpha').read(context('alpha')),bv=await make('beta').read(context('beta'));
 assert.equal(av.contexts[0].id,'business-alpha');assert.equal(bv.contexts[0].id,'business-beta');assert(!JSON.stringify(av).includes('Foreign private'));
 assert(av.results.every(result=>result.observedAt===at&&result.qualification.includes('not an independently verified')));assert(av.contexts[0].qualification.includes('not legal ownership'));
 assert.deepEqual(reads,['alpha','beta']);
});

function readiness(name,{nativeReady=true}={}){
 let runtimeCalls=0,nativeCalls=0;
 const adapter=new WorkforceReadinessAdapter({scope:authorization(name),policy:{provider:'fixture-provider',model:'model-'+name,authType:'oauth'},projectRoot:'/fixture/'+name,documentTemplateIds:['DOC-'+name],businessTemplateIds:['ROLE-'+name],now:()=>now,createModelRuntime:async options=>{runtimeCalls++;assert.deepEqual(options,{allowModelNetwork:false,refreshOnCreate:false});return{checkAuth:async()=>({type:'oauth'}),getModel:(provider,model)=>provider==='fixture-provider'&&model==='model-'+name};},verifyAdapter:()=>nativeReady,requestNative:async({path})=>{nativeCalls++;return path==='/v1/health'?{status:'ok'}:path.includes('/models')?{canonical:true,data:{models:['model-'+name]}}:path.includes('/project/identity')?{canonical:true,project_identity:{status:'verified',scope_ref:{root_path:'/fixture/'+name}}}:{'x-focusa-schema-id':path.split('/').at(-1)};}});
 return{adapter,calls:()=>({runtimeCalls,nativeCalls})};
}

test('runtime readiness policies/cache are instance scoped and do not equate preflight with execution',async()=>{
 const a=readiness('alpha'),b=readiness('beta',{nativeReady:false});
 assert.deepEqual((await a.adapter.read(context('alpha'))).readyTemplateIds,['DOC-alpha','ROLE-alpha']);assert.deepEqual((await b.adapter.read(context('beta'))).readyTemplateIds,['DOC-beta']);
 assert((await a.adapter.read(context('alpha'))).reason.includes('execution is not verified'));assert.equal(a.calls().runtimeCalls,1);
 await assert.rejects(a.adapter.read({...context('alpha'),actor:'foreign'}));assert.equal(a.calls().runtimeCalls,1);
});

function selectedFixture(name,{withRead=true}={}){
 const sessionId='11111111-1111-1111-1111-111111111111',jobId='a'.repeat(32),attachment={session_id:sessionId,attachment_id:'attachment-'+name,workstream:{root_scope:{root_path:'/fixture/'+name},continuity_id:'main'}};
 const binding={sdkSessionId:sessionId,attachmentId:attachment.attachment_id,contextId:'context-'+name,sourceId:'source-'+name,roleProfileId:'role-'+name,roleRevision:1};
 const assignment={requestId:'original-worker',originActor:'operator-'+name,contextId:binding.contextId,state:'complete',jobId,workspace:{installationId:'office-'+name,route:'sdk-fallback',native:binding}};
 const job={id:jobId,modelConfirmed:true,nativeReceipts:[{stage:'attachment-issued',attachment},...(withRead?[{stage:'native-context-tool-completed',sourceId:binding.sourceId,scopeVerified:true}]:[])],activity:withRead?[{type:'tool_execution_end',toolName:'focusa_context_sources_list',state:'completed'}]:[]};
 let nativeReads=0;
 const adapter=new SelectedWorkerDiagnosticsAdapter({scope:authorization(name),readAssignment:async()=>assignment,readJob:async()=>job,verifyJob:(value,original)=>value.id===original.jobId,now:()=>now,requestNative:async({path})=>{nativeReads++;return path.startsWith('/v1/context/sources')?{canonical:true,sources:[{source_id:binding.sourceId,attachment_id:binding.attachmentId,project_root:'/fixture/'+name,continuity_id:'main'}]}:path.startsWith('/v1/roles/profiles')?{profiles:[{role_profile_id:binding.roleProfileId,revision:1,status:'approved',attachment_id:binding.attachmentId}]}:{version:'fixture-version'};}});
 return{adapter,assignment,job,nativeReads:()=>nativeReads};
}

test('selected-worker diagnostics require the retained attachment and actual source tool event, not a finished draft',async()=>{
 const a=selectedFixture('alpha'),input={...context('alpha'),requestId:'original-worker',originActor:'operator-alpha'};
 const result=await a.adapter.read(input);assert.equal(result.coverage.workerVerified,true);assert.equal(result.coverage.nativeTarget,null);assert.equal(result.coverage.sdkTarget.sessionId,'11111111-1111-1111-1111-111111111111');
 assert.equal((await selectedFixture('alpha',{withRead:false}).adapter.read(input)).coverage.workerVerified,false);
 a.assignment.workspace.native.attachmentId='foreign';const before=a.nativeReads();assert.equal((await a.adapter.read(input)).coverage.workerVerified,false);assert.equal(a.nativeReads(),before);
 await assert.rejects(a.adapter.read({...input,requestId:'foreign-worker'}),error=>error.status===404);
});

function preparationFixture(name){
 const c=context(name),root='/fixture/'+name,sessionId='11111111-1111-1111-1111-111111111111',attachment={session_id:sessionId,attachment_id:'attachment-'+name,workstream:{root_scope:{root_path:root},continuity_id:'main'}};let calls=0,contextReads=0;
 const template={id:'ROLE-'+name,contextRequired:true,contextKinds:['client-service'],name:'Preparation specialist',description:'Prepare source review',responsibilities:[],taskPackRefs:[],boundary:'No external actions',output:'Review draft',acceptanceCriteria:[]};
 const requestNative=async q=>{calls++;
  if(q.path.startsWith('/v1/project/identity'))return{canonical:true,project_identity:{status:'verified',scope_ref:{scope_kind:'project',root_path:root}}};
  if(q.path.startsWith('/v1/context/sources?'))return{canonical:true,sources:[{source_id:'source-'+name,attachment_id:attachment.attachment_id,project_root:root,continuity_id:'main'}],state_version:1};
  if(q.path==='/v1/context/sources/commit')return{canonical:true,source:{source_id:'source-'+name}};
  if(q.path.startsWith('/v1/roles/profiles?'))return{profiles:[],state_version:2};
  if(q.path==='/v1/roles/profiles/draft')return{canonical:true,profile:{role_profile_id:'role-'+name,revision:1},state_version:3};
  if(q.path==='/v1/roles/profiles/review')return{canonical:true,profile:{role_profile_id:'role-'+name,revision:1,status:'approved'}};
  if(q.path==='/v1/silent-sessions/preflight')return{canonical:true,ok:true};
  if(q.path.startsWith('/v1/agent/schemas/'))return{'x-focusa-schema-id':q.path.split('/').at(-1),type:'object',properties:{project_root:{type:'string'},continuity_id:{type:'string'},attachment_id:{type:'string'}},required:['project_root','continuity_id','attachment_id']};
  throw Error('Unexpected native fixture route');
 };
 const adapter=new NativeBusinessWorkerPreparationAdapter({scope:authorization(name),executionScope:{projectRoot:root,continuityId:'main'},resolveContext:async()=>{contextReads++;return({id:'context-'+name,name:'Assigned source',kind:'client-service',businessContextRef:'business://'+name,observedAt:at,coverage:'Saved preparation, not completed business work',sourceContext:{sources:[{path:'source.md',text:'Neutral evidence',observedAt:at}]}});},ownerForActor:actor=>actor,templates:[template],requestNative,loadInstalledAdapter:async()=>({makeSessionBootstrapAttachmentKey:()=>({}),runWithAttachmentRuntime:(_binding,fn)=>fn(),setLastProjectIdentity:()=>{},promoteCurrentSessionAttachment:()=>attachment}),reviewerRef:'reviewer-'+name,sessionPolicy:{model:{provider:'fixture-provider',model:'fixture-model',authProfileRef:'approved-fixture'},resources:{maxWallClockSeconds:30,maxOutputBytes:4000,maxTokens:4000,maxTurns:2}},verifyPrimaryProof:proof=>proof.evidenceRef==='proof://'+name,issuerVersion:'fixture-version'});
 const input={request:{owner:c.actor,requestId:'original-request',task:'Review assigned evidence',primary:{confirmedNotStarted:true,outcomeUnknown:false,evidenceRef:'proof://'+name},nativeBusiness:{originActor:c.actor,installationId:c.installationId,templateId:template.id,contextId:'context-'+name}},sessionManager:{getSessionId:()=>sessionId}};
 return{adapter,input,calls:()=>calls,contextReads:()=>contextReads};
}

test('native preparation rejects missing or uncertain primary proof before reading sources or issuing an attachment',async()=>{
 const fixture=preparationFixture('alpha');
 for(const primary of [{},{confirmedNotStarted:true,outcomeUnknown:true,evidenceRef:'proof://alpha'},{confirmedNotStarted:true,outcomeUnknown:false,evidenceRef:'foreign'}])await assert.rejects(fixture.adapter.prepare({...fixture.input,request:{...fixture.input.request,primary}}),/primary-not-started/);
 assert.equal(fixture.calls(),0);assert.equal(fixture.contextReads(),0);
});

test('native preparation performs actual source/role/preflight/tool orchestration but records no Silent Session execution',async()=>{
 const a=preparationFixture('alpha'),b=preparationFixture('beta'),av=await a.adapter.prepare(a.input),bv=await b.adapter.prepare(b.input);
 assert(av instanceof PreparedNativeBusinessWorker);assert.equal(av.native.sourceId,'source-alpha');assert.equal(bv.native.sourceId,'source-beta');assert.equal(av.native.silentSessionId,null);assert.equal(av.native.reason,'native_execution_not_verified');assert.equal(av.hasReadSource(),false);
 await av.tools[0].execute('read',{});assert.equal(av.hasReadSource(),true);assert.equal(bv.hasReadSource(),false);assert(a.calls()>8);
});

test('protected metadata custody and scope are verified before native source reads',async()=>{
 let reads=0;const scope=authorization('alpha'),read=()=>{reads++;return{read:input=>unavailableWorkerActivity(input.installationId,input.saveScope)};};
 const adapter=new ProtectedNativeActivityAdapter({scope,loadBinding:async()=>({binding:{installationId:'office-alpha'},proof:{ownerVerified:true,scopeVerified:true,mode:0o644,bytes:100}}),verifyBindingProof:()=>true,readerFactory:read});
 assert.equal((await adapter.read(context('alpha'))).state,'unavailable');assert.equal(reads,0);
 const trusted=new ProtectedNativeActivityAdapter({scope,trustedBinding:{installationId:'office-alpha'},readerFactory:read});await assert.rejects(trusted.read({...context('alpha'),actor:'foreign'}));assert.equal(reads,0);assert.equal((await trusted.read(context('alpha'))).state,'unavailable');assert.equal(reads,1);
 const verified=new ProtectedNativeActivityAdapter({scope,loadBinding:async()=>({binding:{installationId:'office-alpha'},proof:{ownerVerified:true,scopeVerified:true,mode:0o600,bytes:100}}),verifyBindingProof:()=>true,readerFactory:read});
 await verified.read(context('alpha'));assert.equal(reads,2);
 assert.throws(()=>new ProtectedNativeActivityAdapter({scope}),/custody proof/);
});

test('capacity and workspace diagnostic wrappers authorize before native work and retain the existing owners',async()=>{
 const scope=authorization('alpha');let capacityReads=0,diagnosticReads=0,samples=0;
 const capacity=new WorkforceCapacityAdapter({scope,readCapacity:async()=>{capacityReads++;return{active:0,limit:1,available:1};},resourceOptions:{diskPath:'/fixture/data',now:()=>now,wait:async()=>{},sampleMs:1,memoryReserveBytes:1,diskReserveBytes:1,readNative:()=>({cpu:{total:++samples*100,idle:samples*90,at:samples*10,cores:2,cgroupUsage:null},memory:{usedBytes:1,totalBytes:100,availableBytes:99},disk:{usedBytes:1,totalBytes:100,availableBytes:99}})}});
 await assert.rejects(capacity.read({...context('alpha'),actor:'foreign'}));assert.equal(capacityReads,0);assert.equal((await capacity.read(context('alpha'))).admission.allowed,true);
 const diagnostics=new WorkforceDiagnosticsAdapter({scope,nativeScope:{projectRoot:'/fixture',continuityId:'main',workingSubpathId:'primary'},now:()=>now,requestNative:async()=>{diagnosticReads++;throw Error('not used for unresolved selected worker');}});
 await assert.rejects(diagnostics.read({...context('alpha'),actor:'foreign'}));assert.equal(diagnosticReads,0);
 const selected=await diagnostics.read({...context('alpha'),requestId:'original-worker'});assert.equal(selected.coverage.workerVerified,false);assert.equal(diagnosticReads,0);
});

test('recorded native plan cache is actor-qualified rather than sharing a first reader’s source',async()=>{
 const scope=new WorkforceInstallationScope({installationId:'shared-office',authorize:()=>true}),adapter=new RecordedBusinessEvidenceAdapter({scope,now:()=>now,planBinding:{projectRoot:'/fixture/shared',continuityId:'main',title:'Assigned plan'},contextBinding:{id:'shared-context',name:'Shared business',summary:'Connected work'},readReceipts:async()=>[],readEvents:async()=>[],verifySource:()=>true,readNativePlan:async input=>({canonical:true,project_root:'/fixture/shared',continuity_id:'main',workpoint:{continuity_id:'main',workpoint_id:'plan-'+input.actor,updated_at:at,next_slice:'Review '+input.actor+' assigned work',action_intent:{verification_hooks:['Read the exact original result']}}})});
 const a=await adapter.read({actor:'principal-a',installationId:'shared-office',saveScope:scopeHash}),b=await adapter.read({actor:'principal-b',installationId:'shared-office',saveScope:'b'.repeat(64)});
 assert(a.decisions[0].choice.includes('principal-a'));assert(b.decisions[0].choice.includes('principal-b'));assert(!JSON.stringify(b).includes('principal-a'));
});
