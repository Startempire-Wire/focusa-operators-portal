import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,existsSync,chmodSync,mkdirSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {once} from 'node:events';
import {initialize,doctor as bundleDoctor} from './portal-setup.mjs';
import {portalActorScope} from '../../server/portal-settings.mjs';
import {startCoreService,probeCore} from './core-service.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createPrivilegedPortalControl} from './portal-control.mjs';
import {REQUEST_MARKER} from '../../server/business-source-normalizers.mjs';
import {defaultWidgetLayout} from '../../shared/business-widgets.mjs';
import {createPortalNotificationService} from '../../server/portal-notification-service.mjs';
import {notificationPreferences} from '../../shared/portal-notifications.mjs';
import {createBrowserPortalControls} from '../../shared/portal-agent-controls.mjs';
const exec=promisify(execFile),base=JSON.parse(readFileSync(new URL('./examples/general-services.json',import.meta.url),'utf8'));
const secret=()=>randomBytes(48).toString('hex');
function fixture(root,id){const manifest={...structuredClone(base),installationId:id,hostname:'office.'+id+'.example.test',business:{...base.business,name:id+' business',assistantName:id+' assistant'},access:{ownerActors:[id+'-owner'],viewerActors:[id+'-viewer']}};const bundleDirectory=join(root,id+'-bundle');initialize(manifest,bundleDirectory);return {bundleDirectory,stateRoot:join(root,id+'-state'),origin:'https://'+manifest.hostname,bridgeSecret:secret(),port:0,owner:id+'-owner',viewer:id+'-viewer',id};}
const options=f=>{const {owner,viewer,id,...opts}=f;return opts;};
async function request(core,f,path,{actor=f.owner,bridge=f.bridgeSecret,body,origin=f.origin,method=body?'POST':'GET',expectedActorScope}={}){return fetch('http://127.0.0.1:'+core.port+path,{method,headers:{'x-portal-actor':actor,'x-portal-bridge-secret':bridge,...expectedActorScope?{'x-portal-expected-actor-scope':expectedActorScope}:{},...(method==='POST'?{origin,'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(4000)});}
const read=async(core,f,path,patch)=>{const r=await request(core,f,path,patch);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);return r.json();};
async function temporary(run){const root=mkdtempSync(join(tmpdir(),'portable-core-'));try{return await run(root);}finally{rmSync(root,{recursive:true,force:true});}}

test('two unrelated loopback services keep settings, board, sources, identity and logs disjoint across real restart',()=>temporary(async root=>{
 const a=fixture(root,'clinic'),b=fixture(root,'repair');let readsA=0,readsB=0;
 const source=f=>({binding:{schema:1,installationId:f.id,account:f.id+'@example.test',requestActor:f.owner,readActors:[f.owner,f.viewer],root:join(root,f.id+'-sources'),paths:{requests:'requests.sqlite'},enabled:['requests'],assistantName:f.id+' assistant',documentBusinessName:f.id+' business',trackers:[]},admitRoot:()=>true,readRequests:()=>{if(f.id==='clinic')readsA++;else readsB++;return [];}});
 const oa={...options(a),sourceOptions:source(a)},ob={...options(b),sourceOptions:source(b)};let ca,cb;
 try{
  ca=await startCoreService(oa);cb=await startCoreService(ob);assert.equal(ca.host,'127.0.0.1');assert.notEqual(ca.port,cb.port);
  for(const [core,f,other]of [[ca,a,b],[cb,b,a]]){
   assert.equal((await request(core,f,'/api/core/sources',{actor:other.owner})).status,403);assert.equal((await request(core,f,'/api/core/sources',{bridge:other.bridgeSecret})).status,403);assert.equal((await request(core,f,'/api/chat/widget-board',{actor:other.owner})).status,403);
  }
  assert.equal(readsA,0);assert.equal(readsB,0);
  const sa=await read(ca,a,'/api/chat/portal-settings'),sb=await read(cb,b,'/api/chat/portal-settings');assert.equal(sa.settings.businessName,'clinic business');assert.equal(sb.settings.businessName,'repair business');
  assert.equal((await request(ca,a,'/api/chat/portal-settings',{body:{expectedRevision:0,settings:{...sa.settings,businessName:'Clinic revised',portalName:'Clinic office',assistantName:'Clinic desk'}}})).status,200);
  const layout=defaultWidgetLayout(['bookings']);layout[0].config.title='Clinic appointments';const original={expectedRevision:0,widgets:layout,requestId:'clinic-layout-original'};let saved=await request(ca,a,'/api/chat/widget-board',{body:original});assert.equal(saved.status,200);assert.equal((await saved.json()).revision,1);
  const replay=await request(ca,a,'/api/chat/widget-board',{body:original});assert.equal(replay.status,200);assert.equal((await replay.json()).duplicate,true);
  assert.equal((await request(ca,a,'/api/chat/portal-settings',{actor:a.viewer,body:{expectedRevision:1,settings:sa.settings}})).status,403);
  assert.equal((await request(ca,a,'/api/chat/portal-settings',{origin:'https://foreign.example.test',body:{expectedRevision:1,settings:sa.settings}})).status,403);
  assert.equal((await request(ca,a,'/api/chat/portal-settings',{body:{expectedRevision:1,settings:sa.settings,installationId:b.id}})).status,400);
  assert.equal((await request(ca,a,'/api/chat/widget-board',{actor:b.owner,body:{expectedRevision:1,widgets:layout}})).status,403);
  assert.equal((await read(ca,a,'/api/chat/portal-manifest')).name,'Clinic office');assert.equal((await read(ca,a,'/manifest.webmanifest')).name,'Clinic office');assert.equal((await read(cb,b,'/api/chat/portal-manifest')).name,'Focusa Operators Portal');assert.equal((await read(cb,b,'/api/chat/widget-board')).revision,0);
  await read(ca,a,'/api/core/sources');assert.equal(readsA,1);assert.equal(readsB,0);await read(cb,b,'/api/core/sources');assert.equal(readsB,1);
  const before=ca.bootId,oldPort=ca.port;await ca.close();await assert.rejects(fetch('http://127.0.0.1:'+oldPort+'/api/core/health',{signal:AbortSignal.timeout(1000)}));assert.equal(existsSync(join(a.stateRoot,'core.lock.private.json')),false);ca=await startCoreService(oa);assert.notEqual(ca.bootId,before);
  assert.equal((await read(ca,a,'/api/chat/portal-settings')).settings.businessName,'Clinic revised');const persisted=await read(ca,a,'/api/chat/widget-board');assert.equal(persisted.revision,1);assert.equal(persisted.widgets[0].title,'Clinic appointments');const restartReplay=await request(ca,a,'/api/chat/widget-board',{body:original});assert.equal((await restartReplay.json()).duplicate,true);assert.equal((await read(cb,b,'/api/chat/portal-settings')).settings.businessName,'repair business');
  const checked=await probeCore({...options(a),port:ca.port,actor:a.owner});assert.equal(checked.status,'loopback-core-read-checks-passed');assert.equal(checked.settingsRevision,1);assert.equal(checked.writeAcceptance,'not-attempted');assert.equal(checked.businessAcceptance,'not-tested');await assert.rejects(probeCore({...options(a),stateRoot:join(root,'wrong-state'),port:ca.port,actor:a.owner}),/running_core_identity_mismatch/);
  assert.equal(bundleDoctor(a.bundleDirectory).status,'local-bundle-valid');assert.equal(bundleDoctor(b.bundleDirectory).status,'local-bundle-valid');
  for(const f of [a,b]){const lines=readFileSync(join(f.stateRoot,'logs/requests.private.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x));assert(lines.length>0);assert(lines.every(row=>row.installationId===f.id));const log=JSON.stringify(lines);for(const forbidden of [a.bridgeSecret,b.bridgeSecret,'Clinic revised','Clinic desk','Clinic appointments','x-portal-actor'])assert.equal(log.includes(forbidden),false);}
 }finally{await ca?.close();await cb?.close();}
}));

test('default core is actually disconnected and denied/malformed requests never call a widget source',()=>temporary(async root=>{
 const f=fixture(root,'neutral');let reads=0;const core=await startCoreService({...options(f),readWidgetSnapshot:async()=>{reads++;return null;}});try{
  for(const path of ['/api/core/health','/api/chat/portal-settings','/api/chat/widget-board','/api/chat/portal-manifest','/api/core/sources','/api/chat/business','/api/core/shutdown'])assert.equal((await request(core,f,path,{actor:'not-assigned'})).status,403);assert.equal(reads,0);
  const health=await read(core,f,'/api/core/health');assert.equal(health.actorScope,portalActorScope({installationId:f.id,actor:f.owner}));const viewerIdentity=await read(core,f,'/api/core/health',{actor:f.viewer});assert.notEqual(viewerIdentity.actorScope,health.actorScope);assert.equal(reads,0);const wrongScope=portalActorScope({installationId:f.id,actor:f.viewer});for(const method of['GET','POST']){const rejected=await request(core,f,'/api/chat/widget-board',{expectedActorScope:wrongScope,method,...method==='POST'?{body:{operation:'not-parsed'}}:{}});assert.equal(rejected.status,409);assert.equal((await rejected.json()).code,'actor_scope_mismatch');}assert.equal(reads,0);assert.equal((await read(core,f,'/api/core/health',{expectedActorScope:health.actorScope})).actorScope,health.actorScope);assert.equal(reads,0);assert.equal(health.capabilities.sources,'disconnected');assert.equal(health.productionDeployment,false);assert.equal(health.businessAcceptance,'not-tested');const sources=await read(core,f,'/api/core/sources');assert.equal(sources.available,false);assert.equal(sources.office.items.length,0);const records=await read(core,f,'/api/chat/business');assert.equal(records.available,false);assert.equal(records.current,false);assert.equal(records.recordCoverage.complete,false);assert.deepEqual(records.office.items,[]);
  const board=await read(core,f,'/api/chat/widget-board');assert.equal(reads,1);assert(board.widgets.every(w=>w.sourceStatus==='not-connected'&&w.metric.value===null));assert.equal((await request(core,f,'/api/core/sources?account=foreign&root=/private')).status,200);assert.equal((await request(core,f,'/unknown?token=private')).status,404);assert.equal((await request(core,f,'/api/core/health',{method:'DELETE'})).status,405);
  assert.equal((await request(core,f,'/api/core/shutdown',{actor:f.viewer,method:'POST'})).status,403);assert.equal((await request(core,f,'/api/core/shutdown',{method:'POST',origin:'https://evil.example.test'})).status,403);
 }finally{await core.close();}
}));

test('conflicting state, concurrent state use, unsafe paths, public modes and mismatched source bindings fail closed',()=>temporary(async root=>{
 const a=fixture(root,'first'),b=fixture(root,'second');let core;try{
  for(const patch of [{bridgeSecret:'short'},{origin:'http://'+base.hostname},{origin:'https://wrong.example.test'},{port:-1},{stateRoot:a.bundleDirectory},{stateRoot:'/etc/portal-fixture'},{stateRoot:join(root,'missing-parent','state')}])await assert.rejects(startCoreService({...options(a),...patch}));
  const foreign=join(root,'unrecognized');mkdirSync(foreign,{mode:0o700});writeFileSync(join(foreign,'keep'),'fixture');await assert.rejects(startCoreService({...options(a),stateRoot:foreign}),/unrecognized_existing_state_refused/);assert.equal(readFileSync(join(foreign,'keep'),'utf8'),'fixture');
  const linked=join(root,'link');symlinkSync(root,linked);await assert.rejects(startCoreService({...options(a),stateRoot:join(linked,'state')}),/symlink_path_refused/);
  core=await startCoreService(options(a));await assert.rejects(startCoreService(options(a)),/core_state_in_use_or_unclean/);await assert.rejects(startCoreService({...options(b),stateRoot:a.stateRoot}),/state_installation_mismatch/);assert.equal((await read(core,a,'/api/core/health')).status,'core-ready');await core.close();
  chmodSync(a.stateRoot,0o755);await assert.rejects(startCoreService(options(a)),/private_state_permissions_required/);chmodSync(a.stateRoot,0o700);
  const binding={schema:1,installationId:b.id,account:'second@example.test',requestActor:a.owner,readActors:[a.owner],root:join(root,'sources'),paths:{},enabled:[],assistantName:'Office',documentBusinessName:'Business',trackers:[]};await assert.rejects(startCoreService({...options(a),sourceOptions:{binding}}),/source_installation_scope_mismatch/);
 }finally{await core?.close();}
}));

test('documented CLI serve, doctor and stop operate an actual child service without leaving a process or bundle mutation',()=>temporary(async root=>{
 const f=fixture(root,'command'),tool=new URL('./core-service.mjs',import.meta.url).pathname,env={PATH:process.env.PATH,NODE_NO_WARNINGS:'1',PORTAL_CORE_BRIDGE_SECRET:f.bridgeSecret};
 const flags=['--bundle',f.bundleDirectory,'--state-root',f.stateRoot,'--origin',f.origin,'--port','0'],child=spawn(process.execPath,[tool,'serve',...flags],{env,stdio:['ignore','pipe','pipe']});let output='',errors='',ready;const started=new Promise((resolve,reject)=>{child.stdout.on('data',chunk=>{output+=chunk;const line=output.split('\n')[0];try{const value=JSON.parse(line);if(value.status==='core-listening')resolve(value);}catch{}});child.stderr.on('data',chunk=>errors+=chunk);child.once('error',reject);child.once('exit',code=>{if(!ready)reject(Error('child exited before ready: '+code));});});
 try{
  ready=await Promise.race([started,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('core start timeout')),4000);timer.unref();})]);assert.equal(ready.host,'127.0.0.1');assert.equal(ready.productionDeployment,false);
  const actual=['--bundle',f.bundleDirectory,'--state-root',f.stateRoot,'--origin',f.origin,'--port',String(ready.port),'--actor',f.owner];const checked=await exec(process.execPath,[tool,'doctor',...actual],{env,timeout:6000});assert.equal(JSON.parse(checked.stdout).status,'loopback-core-read-checks-passed');
  await assert.rejects(exec(process.execPath,[tool,'doctor',...actual],{env:{...env,PORTAL_CORE_BRIDGE_SECRET:secret()},timeout:6000}));
  const exited=once(child,'exit'),stopped=await exec(process.execPath,[tool,'stop',...actual],{env,timeout:6000});assert.equal(JSON.parse(stopped.stdout).status,'stop-request-accepted');assert.equal(JSON.parse(stopped.stdout).processExitVerified,false);const [code]=await exited;assert.equal(code,0);await assert.rejects(fetch('http://127.0.0.1:'+ready.port+'/api/core/health',{signal:AbortSignal.timeout(1000)}));assert.equal(existsSync(join(f.stateRoot,'core.lock.private.json')),false);assert.equal(bundleDoctor(f.bundleDirectory).status,'local-bundle-valid');assert.equal(output.includes(f.bridgeSecret),false);assert.equal(errors.includes(f.bridgeSecret),false);
 }finally{if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}}
}));


test('scoped portable business records use real bound request databases; CLI, viewers, denial and legacy source read stay consistent',()=>temporary(async root=>{
 const services=[];
 try{for(const id of ['record-a','record-b']){
  const f=fixture(root,id),sourceRoot=join(root,id+'-source');mkdirSync(sourceRoot,{mode:0o700});
  const binding={schema:1,installationId:id,account:id+'@example.test',requestActor:f.owner,readActors:[f.owner,f.viewer],root:sourceRoot,paths:{requests:'requests.sqlite'},enabled:['requests'],assistantName:id+' partner',documentBusinessName:id+' office',trackers:[]};
  writeFileSync(join(sourceRoot,'.portal-business-source.json'),JSON.stringify({schema:1,installationId:id,account:binding.account,requestActor:f.owner}),{mode:0o600});
  const db=new DatabaseSync(join(sourceRoot,'requests.sqlite'));db.exec('CREATE TABLE conversations(id TEXT,owner TEXT,office_context TEXT);CREATE TABLE turns(id TEXT,request_id TEXT,conversation_id TEXT,input TEXT,status TEXT,created_at TEXT,office_context TEXT)');
  for(const actor of [f.owner,'foreign-owner']){db.prepare('INSERT INTO conversations VALUES(?,?,?)').run(actor,actor,'business');db.prepare('INSERT INTO turns VALUES(?,?,?,?,?,?,?)').run(actor,actor,actor,REQUEST_MARKER+JSON.stringify({version:1,key:actor,mode:'check',title:actor+' source review'}),'complete','2026-11-20T12:00:00Z',null);}db.close();
  const core=await startCoreService({...options(f),sourceOptions:{binding,now:()=>Date.parse('2026-11-26T18:00:00Z')}});services.push(core);
  const raw=await read(core,f,'/api/chat/business?installationId=foreign&actor=foreign&root=/private'),viewer=await read(core,f,'/api/chat/business',{actor:f.viewer});
  assert.equal(raw.schema,'portal-business-records.v1');assert.equal(raw.installationId,id);assert.notEqual(raw.saveScope,viewer.saveScope);assert.equal(raw.recordCoverage.complete,false);assert.equal(raw.office.items.length,1);assert(raw.office.items.every(r=>r.title.startsWith(f.owner)&&r.businessOutcomeVerified===false));assert.equal(raw.office.items[0].observedAt,'2026-11-20T12:00:00.000Z');assert.equal(raw.office.items[0].status,'response_ready');assert.equal(raw.work.length,0);assert.equal(raw.sourceCheckedAt,null);
  const legacy=await read(core,f,'/api/core/sources');assert.deepEqual(raw.office,legacy.office);assert.equal(legacy.schema,undefined);assert.equal(legacy.installationId,undefined);
  assert.equal((await request(core,f,'/api/chat/business',{actor:'foreign-owner'})).status,403);assert.equal((await request(core,f,'/api/chat/business',{bridge:secret()})).status,403);assert.equal((await request(core,f,'/api/chat/business',{method:'POST'})).status,405);
  function client(installationId=id){const suffix=id+'-'+installationId,secretFile=join(root,suffix+'.secret'),configFile=join(root,suffix+'.private.json');writeFileSync(secretFile,f.bridgeSecret,{mode:0o600});writeFileSync(configFile,JSON.stringify({schema:1,installationId,origin:f.origin,baseUrl:'http://127.0.0.1:'+core.port,mode:'portable-bridge',actor:f.owner,secretFile,journalDirectory:join(root,id+'-intents'),technicalScope:false}),{mode:0o600});return createPrivilegedPortalControl({configFile});}
  assert.deepEqual((await client().execute('records.read')).result,raw);await assert.rejects(client('foreign').execute('records.read'),e=>e.code==='control_scope_mismatch');
  // The source-root marker remains authoritative on each read, even while the core is healthy.
  writeFileSync(join(sourceRoot,'.portal-business-source.json'),JSON.stringify({schema:1,installationId:'foreign',account:binding.account,requestActor:f.owner}),{mode:0o600});const unavailable=await read(core,f,'/api/chat/business');assert.equal(unavailable.available,false);assert.equal(unavailable.current,false);assert.equal(unavailable.recordCoverage.complete,false);assert.deepEqual(unavailable.office.items,[]);assert.equal(unavailable.office.sources[0].state,'unavailable');
 }}finally{await Promise.all(services.map(s=>s.close()));}
}));

test('workforce console routes the same typed owner assignment and rejects viewers before dispatch',()=>temporary(async root=>{
 const f=fixture(root,'workforce');const calls=[],originals=new Map();const core=await startCoreService({...options(f),workforceResourcesReader:async()=>({state:'current',checkedAt:new Date().toISOString(),cpu:{usagePercent:1,cores:2},memory:{usedBytes:1,totalBytes:10,availableBytes:9},disk:{usedBytes:1,totalBytes:10},workers:{active:0,limit:3,available:3},admission:{allowed:true,reason:'Existing capacity available.'}}),workforceDispatch:async input=>{calls.push(input);if(input.operation==='list')return [...originals.values()];if(input.operation==='assignment')return originals.get(input.requestId)??null;const original={requestId:input.requestId,templateId:input.templateId,task:input.task,state:'running',result:null,details:input.assignment??null};originals.set(input.requestId,original);return original;}});
 try{
  const catalog=await read(core,f,'/api/chat/workforce?operation=catalog');assert.equal(catalog.kind,'catalog');assert.equal(catalog.templates.length,2);assert.equal(catalog.installationId,f.id);
  const before=calls.length;assert.equal((await request(core,f,'/api/chat/workforce?operation=catalog',{actor:f.viewer})).status,403);assert.equal(calls.length,before);
  const original={operation:'assign',requestId:'portable-assignment-original',templateId:'RES-01',task:'Read approved documents and summarize the evidence.'};const assigned=await read(core,f,'/api/chat/workforce',{body:original});assert.equal(assigned.assignment.requestId,original.requestId);assert.equal(calls.at(-1).actor,f.owner);assert.equal(calls.at(-1).installationId,f.id);
  assert.equal((await request(core,f,'/api/chat/workforce',{body:original,expectedActorScope:portalActorScope({installationId:f.id,actor:f.viewer})})).status,409);
  assert.equal((await request(core,f,'/api/chat/workforce',{body:{...original,actor:f.viewer}})).status,400);
 }finally{await core.close();}
}));

test('installed notifications expose the same actor-scoped owner to browser and CLI after a lost CLI response',()=>temporary(async root=>{
 const f=fixture(root,'updates');let evidenceReads=0;
 const core=await startCoreService({...options(f),notificationFactory:({db,installationId,owners,readers})=>createPortalNotificationService({db,installationId,canRead:actor=>[...owners,...readers].includes(actor),canReadTechnical:actor=>owners.includes(actor),canPublish:actor=>owners.includes(actor),verifyEvidence:async({installationId:id,event})=>{evidenceReads++;return{verified:true,currentTransition:true,meaningfulChange:true,installationId:id,sourceRef:event.sourceRef,transitionRef:event.transitionRef,kind:event.kind,observedAt:event.observedAt,receiptRef:'offline-proof',recipients:[f.owner],completionVerified:event.kind==='work.completed'};}})});
 try{
  assert.equal((await read(core,f,'/api/core/health')).capabilities.notifications.configured,true);
  const secretFile=join(root,'updates.secret'),configFile=join(root,'updates.private.json');writeFileSync(secretFile,f.bridgeSecret,{mode:0o600});writeFileSync(configFile,JSON.stringify({schema:1,installationId:f.id,origin:f.origin,baseUrl:'http://127.0.0.1:'+core.port,mode:'portable-bridge',actor:f.owner,secretFile,journalDirectory:join(root,'update-intents'),technicalScope:false}),{mode:0o600});let posts=0;
  const cli=createPrivilegedPortalControl({configFile,fetchImpl:async(url,init)=>{const response=await fetch(url,init);if(init.method==='POST'){posts++;throw Error('Synthetic lost saved-preferences response');}return response;}}),input={requestId:'installed-preference-original',expectedRevision:0,preferences:{...notificationPreferences(),durationSeconds:7}};
  const saved=await cli.execute('notifications.preferences.save',input);assert.equal(saved.state,'confirmed');assert.equal(saved.result.revision,1);assert.equal(posts,1);assert.equal((await cli.execute('notifications.preferences.save',input)).state,'confirmed');assert.equal(posts,1);
  assert.equal((await request(core,f,'/api/chat/notifications?operation=preferences',{actor:f.viewer,body:{operation:'preferences-save',requestId:'viewer-choice',expectedRevision:0,preferences:notificationPreferences()}})).status,200);assert.equal((await read(core,f,'/api/chat/notifications?operation=preferences',{actor:f.viewer})).preferences.durationSeconds,12,'viewer preference is independent of owner');
  assert.equal((await request(core,f,'/api/chat/notifications?operation=list&audience=technical',{actor:f.viewer})).status,403);await assert.rejects(cli.execute('notifications.technical.read',{}),e=>e.status===403);
  const actorScope=portalActorScope({installationId:f.id,actor:f.owner}),store=new Map(),storage={get length(){return store.size;},key:n=>[...store.keys()][n]??null,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const browser=createBrowserPortalControls({origin:'http://127.0.0.1:'+core.port,installationId:f.id,actorScope,storage,fetchImpl:(url,init)=>fetch(url,{...init,headers:{...init.headers,'x-portal-actor':f.owner,'x-portal-bridge-secret':f.bridgeSecret,...init.method==='POST'?{origin:f.origin}:{}}})});
  assert.equal((await browser.execute('notifications.preferences.read',{})).result.preferences.durationSeconds,7);assert.equal((await browser.execute('notifications.request.read',{requestId:input.requestId})).receipt.requestReceipt.kind,'preferences-save');
  const event={eventId:'installed-source-transition',kind:'work.completed',sourceRef:'assignment:offline',transitionRef:'assignment:offline:completed',observedAt:new Date().toISOString(),severity:'important',href:'/work'};
  assert.equal((await request(core,f,'/api/chat/notifications',{body:{operation:'publish',event}})).status,200);assert.equal(evidenceReads,1);const events=await browser.execute('notifications.read',{afterSequence:0,limit:100});assert.equal(events.result.events.length,1);assert.equal(events.result.events[0].category,'completion');assert.equal(events.result.events[0].verified,true);
  const mismatch=await request(core,f,'/api/chat/notifications?operation=preferences',{expectedActorScope:portalActorScope({installationId:f.id,actor:f.viewer})});assert.equal(mismatch.status,409);assert.equal((await mismatch.json()).code,'actor_scope_mismatch');
 }finally{await core.close();}
}));
