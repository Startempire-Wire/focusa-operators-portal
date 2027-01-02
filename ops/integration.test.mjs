import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {chmodSync,mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {join} from 'node:path';
import http from 'node:http';
import {AccessIdentity,gateway} from './access.mjs';
import {prepare} from './prepare.mjs';
import {start,workflowOptions,networkOptions} from './runtime.mjs';
import {RuntimeObserver,activityReader} from './activity.mjs';
import {createBrowserPortalControls} from '../portal/shared/portal-agent-controls.mjs';
import {FRONTEND_ROUTES} from '../portal/packages/agent-setup/frontend-build.mjs';

const keys=generateKeyPairSync('rsa',{modulusLength:2048});
const load=async()=>[{...keys.publicKey.export({format:'jwk'}),kid:'test'}];
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const auth={issuer:'https://test.cloudflareaccess.com',aud:'a'.repeat(64),users:{'owner@example.test':'business-owner'}};
function signed(overrides={}){
 const now=Math.floor(Date.now()/1000);
 const input=b64({alg:'RS256',kid:'test'})+'.'+b64({aud:[auth.aud],iss:auth.issuer,iat:now,exp:now+120,type:'app',sub:'fixture',email:'owner@example.test',...overrides});
 return input+'.'+sign('RSA-SHA256',Buffer.from(input),keys.privateKey).toString('base64url');
}
test('only a valid application, principal and time window reach the actor',async()=>{
 const identity=new AccessIdentity(auth,load);
 assert.equal(await identity.resolve(signed()),'business-owner');
 for(const v of [null,'broken',signed()+'x',signed({type:'service_token'}),signed({aud:['other']}),signed({exp:1}),signed({nbf:9999999999}),signed({email:'outsider@example.test'}),signed({iss:'https://other.example.test'})])assert.equal(await identity.resolve(v),null);
});
const observer=new RuntimeObserver({agent:'desk',installationId:'first',assistantName:'North',omit:['private']});
function activity(){
 const now=Date.now(),row={agentId:'desk',status:'running',hasActiveRun:true,updatedAt:now};
 return observer.project({sessions:[{...row,key:'agent:desk:main'}, {...row,key:'agent:desk:subagent:1',label:'private work'}, {...row,key:'agent:other:subagent:1'}, {...row,key:'agent:desk:subagent:2',status:'done',hasActiveRun:false,parentSessionKey:'agent:desk:main'}]},
 {jobs:[{id:'internal',agentId:'desk',enabled:true,name:'Daily review',payload:{kind:'agentTurn',message:'do not publish'},state:{lastRunAtMs:now-1000,lastRunStatus:'ok'}}]},now,
 {requesterSessionKey:'agent:desk:main',active:[{sessionKey:'agent:desk:subagent:3',status:'running',startedAt:now}],recent:[{sessionKey:'agent:desk:subagent:2',status:'done',endedAt:now}]});
}
test('native sessions, active children and workflows stay distinct and are deduplicated',()=>{
 const f=activity();assert.equal(f.workers.length,4);
 assert.equal(f.workers.filter(w=>w.status==='running').length,2);
 assert.equal(f.workers.filter(w=>w.kind==='sub-agent').length,2);
 assert.doesNotMatch(JSON.stringify(f),/internal|private work|do not publish|agent:desk/);
 assert.equal(observer.project({sessions:[]},null).state,'partial');
 assert.throws(()=>observer.project(null,null));
});
function call(port,url,host,jwt,method='GET',extra={},body=undefined){
 return new Promise((resolve,reject)=>{
  const req=http.request({host:'127.0.0.1',port,path:url,method,headers:{host,...(jwt?{'cf-access-jwt-assertion':jwt}:{}),...extra}},res=>{
   const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:res.headers})));
  });req.on('error',reject);req.end(body);
 });
}
test('two brands, real core, frontend, signed gateway and canonical read controls',async t=>{
 const root=mkdtempSync(join(tmpdir(),'office-test-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const id of ['first','second']){
  const dir=join(root,id);mkdirSync(dir,{mode:0o700});mkdirSync(join(dir,'feed'),{mode:0o700});
  const f=activity(),path=join(dir,'feed/activity.json');writeFileSync(path,JSON.stringify(f));
  const m=JSON.parse(readFileSync(new URL('../portal/packages/agent-setup/examples/general-services.json',import.meta.url)));
  m.installationId=id;m.hostname=id+'.example.test';m.business.name=id+' Company';m.branding.portalName=id+' Office';m.business.assistantName=id+' assistant';
  const frontend=join(dir,'frontend'),digest=prepare(dir,frontend,m,'a'.repeat(40));
  const config={manifest:m,auth:{...auth,aud:(id==='first'?'a':'b').repeat(64)},port:0};
  config.observer={agent:'desk'};
  if(id==='first')config.assistantLink={installationId:id,actor:'business-owner',url:'https://assistant.example.test/chat'};
  config.calendar={actor:'business-owner',account:'owner@example.test',calendarId:'primary',cache:join(dir,'missing-calendar')};
  const assigned={provider:'tailscale',installationId:id,actor:'business-owner',localDeviceId:'host',
   devices:[{deviceId:'host',label:'Office server',kind:'cloud'},{deviceId:'desk',label:'Front desk',kind:'windows'}]};
  if(id==='first')config.network=assigned;
  for(const bad of [{installationId:'foreign'},{actor:'viewer'},{localDeviceId:'absent'},{devices:[assigned.devices[0],assigned.devices[0]]}]){
   assert.throws(()=>networkOptions(m,{...assigned,...bad}),/Invalid private computer assignments/);
  }
  for(const [BackendState,ID] of [['Stopped','host'],['Running','elsewhere']]){
   const {networkSnapshotReader}=networkOptions(m,assigned,async()=>({BackendState,Self:{ID,Online:true},Peer:{desk:{ID:'desk',Online:true}}}));
   const v=await networkSnapshotReader({installationId:id,allowedDeviceIds:['host','desk']});
   assert.ok(v.devices.every(d=>d.connectivity==='unknown'));
   await assert.rejects(networkSnapshotReader({installationId:id,allowedDeviceIds:['outside']}));
  }
  let deskOnline=true;
  const readStatus=async()=>({BackendState:'Running',Self:{ID:'host',Online:true},Peer:{
   desk:{ID:'desk',Online:deskOnline},outside:{ID:'not-assigned',Online:true,HostName:'private-device'}}});
  const api=await start(dir,config,frontend,digest,{readStatus});
  const server=gateway(config,api,new AccessIdentity(config.auth,load));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const port=server.address().port,jwt=signed({aud:[config.auth.aud]});
  try{
   assert.equal((await call(port,'/today',m.hostname,null,'GET',{'x-portal-actor':'business-owner'})).status,403);
   assert.equal((await call(port,'/today','foreign.test',jwt)).status,403);
   const health='/api/core/health';
   const get=async (path,headers={})=>call(port,path,m.hostname,jwt,'GET',headers);
   assert.equal((await call(port,health,m.hostname,null)).status,403);
   assert.equal((await get(health+'?internal=1')).status,404);
   assert.equal((await call(port,health,m.hostname,jwt,'POST')).status,404);
   const status=await (await get(health)).json();
   assert.deepEqual(Object.keys(status).sort(),['actorScope','capabilities','installationId','status']);
   assert.equal(status.installationId,id);assert.equal(status.status,'core-ready');
   assert.equal(status.capabilities.assistantLink,id==='first'?'https://assistant.example.test/chat':undefined);
   assert.equal(status.capabilities.office.chat,false);assert.equal(status.capabilities.office.connections,true);
   assert.equal((await get(health,{'x-portal-expected-actor-scope':status.actorScope})).status,200);
   assert.equal((await get(health,{'x-portal-expected-actor-scope':'0'.repeat(64)})).status,409);
   assert.equal((await (await get('/api/chat/context')).json()).actionCoverage,'unavailable');
   const capabilityPath='/api/chat/technical/network-capabilities';
   assert.equal((await call(port,capabilityPath,m.hostname,null)).status,403);
   const networkCapability=await (await get(capabilityPath,{'x-portal-surface':'spoofed'})).json();
   assert.equal(networkCapability.schema,'portal-system-capabilities.v1');
   assert.equal(networkCapability.network.canRead,id==='first');
   assert.equal(networkCapability.actorScope,id==='first'?status.actorScope:undefined);
   if(id==='first')assert.equal((await get(capabilityPath,{'x-portal-expected-actor-scope':'0'.repeat(64)})).status,409);
   const networkPath='/api/chat/technical/network';
   assert.equal(status.capabilities.network.canRead,id==='first');
   assert.equal((await call(port,networkPath,m.hostname,null)).status,403);
   assert.equal((await call(port,networkPath,m.hostname,jwt,'POST')).status,403);
   if(id==='first'){
    const network=await (await get(networkPath)).json();
    assert.equal(network.installationId,id);
    assert.deepEqual(network.devices.map(d=>[d.label,d.state]),[['Office server','online'],['Front desk','online']]);
    assert.doesNotMatch(JSON.stringify(network),/not-assigned|private-device/);
    deskOnline=false;
    const second=await (await get(networkPath)).json();
    assert.equal(second.devices[1].state,'offline');
   }else assert.equal((await get(networkPath)).status,503);
   const conn=await (await get('/api/chat/portal-settings?section=connections')).json();
   assert.equal(conn.installationId,id);assert.equal(conn.catalog[0].id,'enabled-workflows');
   const widget=async()=> (await (await get('/api/chat/widget-board')).json()).widgets.find(w=>w.typeId==='routines');
   const routines=await widget();
   const open=routines.actions.find(action=>action.id==='open-records');
   if(id==='first'){
    assert.equal(routines.sourceStatus,'current');assert.equal(routines.metric.value,1);
    assert.equal(open.available,true);assert.equal(open.effect,'read-only');
    assert.equal(open.label,'View workflows');assert.equal(open.href,'/today?view=desk&section=workforce');
   }else{
    assert.notEqual(routines.sourceStatus,'current');assert.equal(open.available,false);
    assert.equal(open.href,'/work');
   }
   assert.equal((await call(port,'/api/core/shutdown',m.hostname,jwt,'POST')).status,404);
   assert.equal((await call(port,'/api/chat/portal-settings',m.hostname,jwt,'POST')).status,403);
   if(id==='second')assert.equal((await call(port,'/api/chat/business',m.hostname,signed())).status,403);
   for(const path of FRONTEND_ROUTES){
    const res=await call(port,path.replace('[ref]','sample'),m.hostname,jwt);
    assert.equal(res.status,200,path);assert.match(res.headers.get('content-type'),/html/);
    if(path==='/today'){
     const nav=(await res.text()).match(/<nav [^>]*aria-label="Office views"[^>]*>(.*?)<\/nav>/s)?.[1];
     assert.ok(nav);assert.deepEqual([...nav.matchAll(/<span[^>]*>([^<]+)<\/span>/g)].map(m=>m[1]),['Overview','Business','Foresight']);
     assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/today','/today?view=desk','/today?view=outlook']);
    }
    if(path==='/settings'){
     const settingsPage=await res.text();
     for(const label of ['Settings sections','Business','Your screen','Connections'])assert.ok(settingsPage.includes(label),label);
    }
   }
   for(const path of ['/settings/team','/settings/team.html']){
    assert.equal((await call(port,path,m.hostname,null)).status,403);
    const moved=await call(port,path+'?view=work',m.hostname,jwt);
    assert.equal(moved.status,307);
    assert.equal(moved.headers.get('location'),'/team?view=work');
   }
   // The previous archive passed the route checks but omitted the mobile shell.
   // Check delivered bundles too; this is not a browser interaction test.
   const site=join(frontend,'site');
   for(const [suffix,marker] of [['.js','More sections'],['.css','section-sheet-overlay']]){
    const asset=readdirSync(site,{recursive:true}).find(path=>
     path.endsWith(suffix)&&readFileSync(join(site,path),'utf8').includes(marker));
    assert.ok(asset,marker);
    const response=await call(port,'/'+asset,m.hostname,jwt);
    assert.equal(response.status,200,asset);
    assert.ok((await response.text()).includes(marker),marker);
   }
   for(let part=0;part<=10;part++){
    const name='fonts/OfficeColorEmoji-'+part+'.woff2';
    const font=await call(port,'/'+name,m.hostname,jwt);
    assert.equal(font.status,200,name);
    assert.equal(font.headers.get('content-type'),'font/woff2');
    assert.deepEqual(Buffer.from(await font.arrayBuffer()),readFileSync(new URL('../portal/app/static/'+name,import.meta.url)));
   }
   const origin='https://'+m.hostname;
   const client=createBrowserPortalControls({origin,storage:null,fetchImpl:async (path,init)=>{
    const u=new URL(path,origin);assert.equal(u.origin,origin);
    return call(port,u.pathname+u.search,m.hostname,jwt,init?.method||'GET',Object.fromEntries(new Headers(init?.headers)));
   }});
   if(id==='first'){
    const technical=createBrowserPortalControls({storage:null,origin,installationId:id,technicalScope:true,
     fetchImpl:async(path,init)=>call(port,new URL(path,origin).pathname,m.hostname,jwt,init?.method||'GET',Object.fromEntries(new Headers(init?.headers)))});
    const result=(await technical.execute('network.read',{})).result;
    assert.equal(result.devices.length,2);assert.equal(result.devices[1].state,'offline');
   }
   const read=async name=>(await client.execute(name,{})).result;
   const settings=await read('settings.read');assert.equal(settings.settings.portalName,m.branding.portalName);
   assert.equal(settings.settings.assistantName,m.business.assistantName);
   const preferences=await read('notifications.preferences.read');
   assert.equal(preferences.installationId,id);
   const calendar=await read('calendar.settings.read');
   assert.equal(calendar.canEdit,false);assert.equal(calendar.canSend,false);
   assert.equal(calendar.catalog.state,'unavailable');
   const business=await read('business.portfolio.read'),catalog=await read('workforce.catalog.read');
   assert.equal(typeof (await (await get('/api/chat/business')).json()).revision,'string');
   assert.equal(business.saveScope,settings.saveScope);assert.equal(business.activity.workers.length,id==='first'?4:0);
   assert.equal(catalog.workspaces.length,id==='first'?4:0);assert.equal(catalog.canAssign,false);
   assert.ok(business.records.recordCoverage.message&&Array.isArray(business.records.office.sources));
   f.checkedAt=new Date(Date.now()-170000).toISOString();writeFileSync(path,JSON.stringify(f));
   const expired=(await read('business.portfolio.read')).activity;
   assert.equal(expired.workers.length,0);assert.equal(expired.state,id==='first'?'stale':'unavailable');
  }finally{server.close();await api.close();}
 }
});

test('signed manual-only bank read, isolated socket, durable receipt, revocation and no workflow service',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'bank-'));
 const feed=join(dir,'feed'),socket=join(feed,'finance.sock'),grant=join(feed,'finance-grant.json');
 mkdirSync(feed,{mode:0o700});
 const m=JSON.parse(readFileSync(new URL('../portal/packages/agent-setup/examples/general-services.json',import.meta.url)));
 m.installationId='bank-test';m.hostname='bank.example.test';
 const frontend=join(dir,'frontend'),digest=prepare(dir,frontend,m,'a'.repeat(40));
 const finance={installationId:m.installationId,businessId:'test-business',actor:'business-owner',revision:'r1',
  accounts:['novo','crimson'].map(provider=>({provider,accountRef:provider+'-private',currency:'USD',maxAgeSeconds:900,deadlineMs:3000}))};
 const config={manifest:m,auth,port:0,finance};
 const endpoint='/api/chat/portal-settings?section=connections',jwt=signed(),seen=[];
 const save=(scope,collect=['novo','crimson'])=>writeFileSync(grant,JSON.stringify({schema:'portal.finance.grant.v1',scope,
  observe:['novo','crimson'],collect,expiresAtMs:Date.now()+60000}),{mode:0o600});
 const collector=http.createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  const {schema,scope,trigger,requestId}=JSON.parse(body);
  seen.push([req.method,req.url,schema,scope.provider,trigger,requestId]);
  const time=new Date().toISOString();
  const observation={...scope,proofRef:'test-'+seen.length,verifiedAt:time,balanceKind:'available',lastAttempt:'ok',
   document:scope.provider==='novo'?{sources:{Novo:{freshness:'fresh',available_usd:'10.33',observed_at:time}},source_coverage:{states:{Novo:'fresh'}}}:
   {status:'ok',balance_usd:'2.01',observed_at:time}};
  res.setHeader('content-type','application/json');res.end(JSON.stringify({schema:'portal.finance.result.v1',trigger,
   requestId:requestId==='mismatch'?'other':requestId,observation}));
 });
 let server,api;
 async function stop(){if(server?.listening)await new Promise(resolve=>server.close(resolve));await api?.close();api=null;}
 t.after(async()=>{await stop();await new Promise(resolve=>collector.close(resolve));rmSync(dir,{recursive:true,force:true});});
 collector.listen(socket);await once(collector,'listening');chmodSync(socket,0o600);
 await assert.rejects(start(dir,{...config,finance:{...finance,installationId:'wrong'}},frontend,digest),/bank assignment/);
 async function boot(){
  api=await start(dir,config,frontend,digest);server=gateway(config,api,new AccessIdentity(auth,load));
  server.listen(0,'127.0.0.1');await once(server,'listening');
 }
 await boot();
 const post=(requestId,operation='refresh-cash',token=jwt,origin='https://'+m.hostname)=>{
  const body=JSON.stringify({operation,sourceId:'bank-observations',optionId:'assigned',...(operation==='read-cash-position'?
   {installationId:m.installationId,businessId:finance.businessId,revision:finance.revision,obligationsCents:2000}:{requestId})});
  return call(server.address().port,endpoint,m.hostname,token,'POST',{origin,'content-type':'application/json','content-length':Buffer.byteLength(body)},body);
 };
 const states=async(...args)=>{const res=await post(...args);assert.equal(res.status,200);const json=await res.json();
  assert.doesNotMatch(JSON.stringify(json),/-private|accountRef|available_usd|balance_usd/);return json.refresh.results.map(r=>r.state);};
 const balance=async()=>{const res=await call(server.address().port,'/api/chat/widget-board',m.hostname,jwt);
  return (await res.json()).widgets.find(w=>w.typeId==='cash-position').metric.value;};
 assert.equal(await balance(),null);assert.equal((await post('invalid','refresh-cash',null)).status,403);
 assert.equal((await post('invalid','refresh-cash',jwt,'https://other.example.test')).status,403);
 assert.deepEqual(await states('absent'),['revoked','revoked']);save({...finance,revision:'r2'});
 assert.deepEqual(await states('wrong'),['revoked','revoked']);save(finance);
 assert.deepEqual(await states('unknown','refresh-cash-receipt'),['not_found','not_found']);assert.equal(seen.length,0);
 assert.deepEqual(await states('first'),['fresh','fresh']);assert.equal(await balance(),12.34);
 const position=async()=>{const res=await post(null,'read-cash-position');assert.equal(res.status,200);
  assert.match(res.headers.get('cache-control'),/no-store/);const result=await res.json();
  assert.equal(result.installationId,m.installationId);assert.equal(result.businessId,finance.businessId);assert.equal(result.revision,finance.revision);
  assert.doesNotMatch(JSON.stringify(result),/accountRef|proofRef|private|document/);return result.position;};
 const first=await position();assert.equal(first.bank_cash,'12.34');assert.equal(first.shortfall,'7.66');assert.equal(first.coveragePercent,'61.70');
 assert.deepEqual(seen.sort(),['crimson','novo'].map(provider=>['POST','/collect','portal.finance.collect.v1',provider,'manual','first']));
 await stop();await boot();assert.equal(await balance(),12.34);
 assert.deepEqual(await states('first','refresh-cash-receipt'),['completed','completed']);
 assert.deepEqual(await states('first'),['duplicate','duplicate']);assert.equal(seen.length,2);
 assert.deepEqual(await states('mismatch'),['unavailable','unavailable']);assert.equal(await balance(),null);
 save(finance,['novo']);assert.deepEqual(await states('partial'),['fresh','revoked']);assert.equal(await balance(),null);
 save(finance);assert.deepEqual(await states('second'),['fresh','fresh']);assert.equal(await balance(),12.34);
 chmodSync(grant,0o644);assert.equal(await balance(),null);assert.equal((await position()).bank_cash,null);assert.equal(seen.length,7);
});

test('scheduled entrypoints actually execute through the live release symlink',async t=>{
 const {symlinkSync}=await import('node:fs');
 const {spawnSync}=await import('node:child_process');
 const dir=mkdtempSync(join(tmpdir(),'launch-test-')); t.after(()=>rmSync(dir,{recursive:true,force:true}));
 symlinkSync(import.meta.dirname,join(dir,'live'));
 for(const target of ['activity','calendar','prepare']){
  // An intentionally absent setup must fail, never silently skip the main entry point.
  const child=spawnSync(process.execPath,[join(dir,'live',target+'.mjs'),join(dir,'absent')],{encoding:'utf8',env:{}});
  assert.notEqual(child.status,0);
  assert.match(child.stderr,/install\.json/);
 }
});

test('only the sole owner gets a complete, current, assigned workflow inventory',async()=>{
 const single={installationId:'first',access:{ownerActors:['business-owner'],viewerActors:[]}};
 let snapshot=activity();
 const read=async ({saveScope,actor})=>{assert.equal(actor,'business-owner');return {...snapshot,saveScope};};
 for(const access of [{ownerActors:['business-owner','second'],viewerActors:[]},{ownerActors:['business-owner'],viewerActors:['viewer']}]){
  assert.deepEqual(workflowOptions({...single,access},read),{});
 }
 const {routineJobsReader}=workflowOptions(single,read);
 const list=()=>routineJobsReader({installationId:'first'});
 const current=await list();
 assert.equal(current.total,1);assert.equal(current.definitions.length,1);
 assert.doesNotMatch(JSON.stringify(current),/private work|do not publish|agent:desk/);
 await assert.rejects(routineJobsReader({installationId:'second'}),/scope/);
 const w=snapshot.workers.find(w=>w.kind==='automation-worker');
 snapshot.workers.push({...w,id:'new-job',status:'idle'});
 const changed=await list();assert.equal(changed.total,2);assert.ok(!('lastRunAt' in changed.jobs[1]));
 for(const state of ['partial','stale','unavailable']){
  snapshot={...snapshot,state};assert.equal(await list(),null);
 }
 snapshot={...activity(),installationId:'second'};assert.equal(await list(),null);
});

test('an installation can bind existing records and published reports without embedding an account or copying a customer',async t=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {REQUEST_MARKER}=await import('../portal/server/business-source-normalizers.mjs');
 const dir=mkdtempSync(join(tmpdir(),'office-source-test-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 mkdirSync(join(dir,'feed'),{mode:0o700});
 const m=JSON.parse(readFileSync(new URL('../portal/packages/agent-setup/examples/general-services.json',import.meta.url)));
 m.installationId='source-test';m.hostname='records.example.test';
 const frontend=join(dir,'frontend'),digest=prepare(dir,frontend,m,'b'.repeat(40));
 const root=join(dir,'approved');mkdirSync(root,{mode:0o700});
 const actor=m.access.ownerActors[0],scope={schema:1,installationId:m.installationId,account:'office@example.test',requestActor:actor};
 const binding={...scope,root,readActors:[actor],paths:{requests:'requests.sqlite'},enabled:['requests'],
  assistantName:m.business.assistantName,documentBusinessName:m.business.name,trackers:[]};
 const marker=join(root,'.portal-business-source.json');
 writeFileSync(marker,JSON.stringify(scope),{mode:0o600});
 const db=new DatabaseSync(join(root,binding.paths.requests));
 const now=new Date(Date.now()-60000).toISOString();
 try{
  db.exec('CREATE TABLE conversations(id TEXT,owner TEXT,office_context TEXT);CREATE TABLE turns(id TEXT,request_id TEXT,conversation_id TEXT,input TEXT,status TEXT,created_at TEXT,office_context TEXT)');
  for(const owner of [actor,'other-owner']){
   db.prepare('INSERT INTO conversations VALUES(?,?,?)').run(owner,owner,'business');
   const record=REQUEST_MARKER+JSON.stringify({version:1,key:owner,mode:'check',title:owner+' source review'});
   db.prepare('INSERT INTO turns VALUES(?,?,?,?,?,?,?)').run(owner,owner,owner,record,'complete',now,null);
  }
 }finally{db.close();}
 const reportId='1'.repeat(32);
 writeFileSync(join(root,reportId+'.json'),JSON.stringify({schema:'portable.business-report.v1',
  id:reportId,recipient:scope.account,kind:'morning',sourceState:'sent_verified',sentAt:now,reportDate:now.slice(0,10),
  title:'Test summary',text:'Isolated report'}),{mode:0o600});
 const config={manifest:m,recordSource:binding,reportSource:{...binding,enabled:[],paths:{}}};
 await assert.rejects(start(dir,{...config,reportSource:{...binding,installationId:'other'}},frontend,digest),/report_installation_scope_mismatch/);
 const core=await start(dir,config,frontend,digest);
 try{
  const status=await core.read('/api/chat/office-status');
  assert.equal(status.capabilities.office.records,true);assert.equal(status.capabilities.office.reports,true);
  const data=await core.read('/api/chat/business');
  assert.equal(data.office.items.length,1);assert.doesNotMatch(JSON.stringify(data),/other-owner/);
  const reports=await core.read('/api/chat/reports');
  assert.equal(reports.reports[0].id,reportId);
  assert.equal((await core.read('/api/chat/reports/'+reportId)).text,'Isolated report');
  writeFileSync(marker,JSON.stringify({...scope,installationId:'other'}));
  await assert.rejects(core.read('/api/chat/reports'),/Core 503/);
 }finally{await core.close();}
});
