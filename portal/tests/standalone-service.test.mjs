import test from'node:test';import assert from'node:assert/strict';import{mkdtempSync,readFileSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{randomBytes}from'node:crypto';import{initialize}from'../packages/agent-setup/portal-setup.mjs';import{startCoreService}from'../packages/agent-setup/core-service.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createPortalControls } from '../shared/portal-agent-controls.mjs';
import { registerPortalWebMCP } from '../shared/portal-webmcp.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { createFinanceRunner } from '../server/finance-runner.mjs';
const base=JSON.parse(readFileSync(new URL('../packages/agent-setup/examples/general-services.json',import.meta.url),'utf8'));
function fixture(root,id){const manifest={...structuredClone(base),installationId:id,hostname:id+'.example.test',business:{...base.business,name:id+' business'},access:{ownerActors:[id+'-owner'],viewerActors:[id+'-viewer']}};const bundleDirectory=join(root,id+'-fixture');initialize(manifest,bundleDirectory);return {bundleDirectory,stateRoot:join(root,id+'-state'),origin:'https://'+manifest.hostname,bridgeSecret:randomBytes(48).toString('hex'),id,owner:id+'-owner',viewer:id+'-viewer'};}
function options(f){const{id,owner,viewer,...value}=f;return value;}
test('standalone bank observations → authenticated board → revocation and restart', () => temporary(async root => {
 const f = fixture(root, 'bank-board');
 const typeId = 'cash-position', sourceId = 'bank', optionId = 'assigned';
 const connections = {
  approvedSources: [{ id: sourceId, label: 'Bank', cardTypes: [typeId], options: [{ id: optionId, label: 'Assigned' }] }],
  defaults: [{ typeId, sourceId, optionId, enabled: true, refreshSeconds: 60 }]
 };
 let live = true, blocked = false, reads = 0;
 const financeBinding = {
  installationId: f.id, businessId: 'business', revision: 'r1', actor: f.owner, readActors: [f.owner, f.viewer],
  sourceId, optionId, accounts: ['novo', 'crimson'].map(provider => ({provider, accountRef: provider+'-private', currency: 'USD', maxAgeSeconds: 900})),
  authorized: b => live && b.actor === f.owner && b.installationId === f.id,
  read(b) {
   reads++;
   const time = new Date().toISOString();
   return {...b, lastAttempt: blocked && b.provider === 'crimson' ? 'login_blocked' : 'ok',
    proofRef: b.provider+'-observation-'+reads, balanceKind: 'available', verifiedAt: time,
    document: b.provider === 'novo' ? {sources:{Novo:{available_usd:'31.49',observed_at:time,freshness:'fresh'}},
     source_coverage:{states:{Novo:'fresh'}}} : {status:'ok', balance_usd:'3.52', observed_at:time}};
  }
 };
 const store = join(root,'assigned-observations.db');
 let db = new DatabaseSync(store);
 const host = {binding: financeBinding, canCollect: financeBinding.authorized, acquire: financeBinding.read};
 let runner = createFinanceRunner({db,...host});
 const configured = {...options(f), coreOptions: {connections}, financeBinding: runner.boardBinding};
 for (const change of [{installationId:'foreign'}, {actor:'foreign'}, {readActors:[f.owner]}])
  await assert.rejects(startCoreService({...configured, financeBinding: {...configured.financeBinding,...change}}), /finance installation/);
 let core = await startCoreService(configured);
 const board = async actor => {
  const response = await request(core, f, '/api/chat/widget-board', {actor});
  assert.equal(response.status, 200);
  assert.doesNotMatch(JSON.stringify(response.value), /-private|accountRef|available_usd|balance_usd/);
  return response.value.widgets.find(w => w.typeId === typeId).metric.value;
 };
 try {
  assert.equal((await request(core, f, '/api/chat/widget-board', {actor:'foreign'})).status, 403);
  assert.equal(reads, 0);
  assert.equal(await board(f.owner), null);
  assert.equal(reads, 0);
  const endpoint = '/api/chat/portal-settings?section=connections';
  const refresh = (requestId, actor = f.owner, extra = {}) => request(core, f, endpoint, {actor, body:{operation:'refresh-cash',sourceId,optionId,requestId,...extra}});
  assert.equal((await request(core,f,endpoint)).value.canRefreshCash,true);
  assert.equal((await refresh('denied',f.viewer)).status,403);
  assert.equal((await refresh('denied',f.owner,{accountRef:'foreign'})).status,400);
  assert.equal((await refresh('denied',f.owner,{optionId:'other'})).status,400);
  assert.equal(reads,0);
  const position=(change={},actor=f.owner)=>request(core,f,endpoint,{actor,body:{operation:'read-cash-position',sourceId,optionId,
   installationId:f.id,businessId:'business',revision:'r1',obligationsCents:4000,...change}});
  assert.equal((await position({},f.viewer)).status,403);
  for(const change of [{installationId:'other'},{businessId:'other'},{revision:'r2'}])assert.equal((await position(change)).status,403);
  for(const change of [{sourceId:'other'},{obligationsCents:-1},{obligationsCents:0.25},{actor:f.owner}])assert.equal((await position(change)).status,400);
  assert.equal((await position()).value.position.bank_cash,null);
  assert.equal(reads,0);
  const first=await refresh('once');
  assert.equal(first.status,200);
  assert.deepEqual(first.value.refresh.results.map(r=>r.state),['fresh','fresh']);
  assert.doesNotMatch(JSON.stringify(first.value.refresh),/accountRef|available_usd|balance_usd|private/);
  assert.equal(await board(f.owner), 35.01);
  const study=(await position()).value;
  assert.equal(study.installationId,f.id);
  assert.equal(study.position.bank_cash,'35.01');
  assert.equal(study.position.shortfall,'4.99');
  assert.doesNotMatch(JSON.stringify(study),/accountRef|proofRef|private|document/);
  assert.equal(reads, 2);
  await core.close();
  db.close();
  db = new DatabaseSync(store);
  runner = createFinanceRunner({db,...host});
  configured.financeBinding = runner.boardBinding;
  core = await startCoreService(configured);
  assert.equal(await board(f.viewer), 35.01);
  assert.equal(reads, 2);
  const lookup = (id, actor=f.owner) => refresh(id,actor,{operation:'refresh-cash-receipt'});
  assert.equal((await lookup('once',f.viewer)).status,403);
  const original = (await lookup('once')).value.refresh;
  assert.equal(original.requestId,'once');
  assert.deepEqual(original.results.map(r=>[r.state,r.observedAt]),[['completed',null],['completed',null]]);
  assert.ok((await lookup('unknown')).value.refresh.results.every(r=>r.state==='not_found'));
  assert.equal(reads,2);
  blocked = true;
  assert.ok((await refresh('once')).value.refresh.results.every(r=>r.state==='duplicate'));
  assert.equal(reads,2);
  assert.deepEqual((await refresh('twice')).value.refresh.results.map(r=>r.state),['fresh','login_blocked']);
  assert.equal(await board(f.viewer), null);
  assert.equal((await position()).value.position.bank_cash,null);
  assert.equal(reads,4);
  blocked = false;
  const controls=createPortalControls({installationId:f.id,request:async ({method,path,body})=>{
   assert.equal(method,body?'POST':'GET');assert.equal(path,endpoint);
   const response=await request(core,f,path,{body});assert.equal(response.status,200);return response.value;
  }});
  const receiptCheck=await controls.execute('connections.refresh-cash.read',{requestId:'twice',sourceId,optionId});
  assert.deepEqual(receiptCheck.results.map(r=>r.state),['completed','login_blocked']);
  assert.equal(reads,4);
  const restored=await controls.execute('connections.refresh-cash',{requestId:'restore',sourceId,optionId});
  assert.deepEqual(restored.results.map(r=>[r.provider,r.state]),[['novo','fresh'],['crimson','fresh']]);
  assert.deepEqual(restored.results.map(r=>r.observedAt),(await runner.position()).observations.map(r=>r.observedAt));
  assert.ok(restored.results.every(r=>Number.isFinite(Date.parse(r.observedAt))));
  const tools=new Map();
  const facade=await registerPortalWebMCP({document:{modelContext:{registerTool:tool=>tools.set(tool.name,tool)}},controls,secureContext:true});
  try {
   const tool=tools.get('portal.connections.refresh-cash');
   assert.equal(tool.annotations.consequentialHint,true);
   assert.equal(tool.annotations.readOnlyHint,false);
   const previous=reads;
   await assert.rejects(tool.execute({requestId:'wrong',sourceId,optionId:'other'}));
   assert.equal(reads,previous);
   const receipt=await tool.execute({requestId:'browser',sourceId,optionId});
   assert.ok(receipt.results.every(r=>r.state==='fresh'));
   assert.equal(reads,previous+2);
  } finally { facade.dispose(); }
  const privateFile=(name,value)=>{const path=join(root,name);writeFileSync(path,value,{mode:0o600});return path;};
  const cli=fileURLToPath(new URL('../packages/agent-setup/portal-control.mjs',import.meta.url));
  const config={schema:1,installationId:f.id,origin:f.origin,baseUrl:`http://127.0.0.1:${core.port}`,mode:'portable-bridge',actor:f.owner,secretFile:privateFile('secret',f.bridgeSecret),journalDirectory:join(root,'cli-journal'),technicalScope:false};
  const input=privateFile('input',JSON.stringify({sourceId,optionId,requestId:'cli'}));
  const invoke=async file=>JSON.parse((await promisify(execFile)(process.execPath,[cli,'connections.refresh-cash','--config',file,'--input',input],{timeout:8000})).stdout);
  const previous=reads;
  await assert.rejects(invoke(privateFile('other-office',JSON.stringify({...config,installationId:'other'}))));
  assert.equal(reads,previous);
  const approved=privateFile('office',JSON.stringify(config));
  assert.ok((await invoke(approved)).results.every(r=>r.state==='fresh'));
  assert.ok((await invoke(approved)).results.every(r=>r.state==='duplicate'));
  assert.equal(reads,previous+2);
  assert.equal(await board(f.owner), 35.01);
  live = false;
  const before = reads;
  assert.equal(await board(f.owner), null);
  assert.equal(reads, before);
  await core.close();
  core = await startCoreService(configured);
  assert.equal(await board(f.viewer), null);
  assert.equal(reads, before);
 } finally { await core.close(); db.close(); }
}));

const businessImpact=()=>({schema:'business-insight-evidence.v1',kind:'canonical-record',sourceRef:'assigned-business/request-one',observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+300000).toISOString(),consequence:'direct-client'});
async function request(core,f,path,{actor=f.owner,body}={}){const r=await fetch('http://127.0.0.1:'+core.port+path,{method:body?'POST':'GET',headers:{'x-portal-actor':actor,'x-portal-bridge-secret':f.bridgeSecret,...body?{origin:f.origin,'content-type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5000)});return{status:r.status,value:await r.json()};}
async function temporary(run){const root=mkdtempSync(join(tmpdir(),'opp-contract-'));try{await run(root);}finally{rmSync(root,{recursive:true,force:true});}}
function binding(f,root){return{schema:1,installationId:f.id,account:f.id+'@example.test',requestActor:f.owner,readActors:[f.owner,f.viewer],root:join(root,f.id+'-sources'),paths:{},enabled:[],assistantName:'Office partner',documentBusinessName:'Business records',trackers:[]};}
test('business/insight APIs reject foreign actors before source reads and retain source dates without unrelated data',()=>temporary(async root=>{
 const a=fixture(root,'north'),b=fixture(root,'south');let reads=0,foreign=false;const make=f=>({...options(f),sourceLinkOrigins:['https://records.example.test'],businessSnapshotReader:async({installationId,actor})=>{reads++;return{installationId:foreign?'other':installationId,actor,business:{available:true,coverage:'Only assigned saved requests.',office:{items:[{id:'request/one',kind:'request',insightEvidence:businessImpact(),title:f.id+' saved request',summary:'A response is ready; completion still needs checking.',status:'response_ready',observedAt:'2026-01-01T12:00:00Z',next:'Check the saved response.',assignedTo:'Office partner',recordHref:'/talk'}],sources:[]}}};}});let ca,cb;
 try{ca=await startCoreService(make(a));cb=await startCoreService(make(b));assert.equal((await request(ca,a,'/api/chat/business',{actor:b.owner})).status,403);assert.equal(reads,0);const first=await request(ca,a,'/api/chat/business/insights');assert.equal(first.status,200);assert.equal(first.value.installationId,a.id);const r=first.value.groups.find(g=>g.id==='follow-through').rows[0];assert.equal(r.title,'north saved request');assert.equal(r.sourceDate,'2026-01-01T12:00:00Z');assert.equal(r.evidence.businessOutcomeVerified,false);assert(!JSON.stringify(first.value).includes('south'));const second=await request(cb,b,'/api/chat/business/insights');assert.notEqual(r.id,second.value.groups.find(g=>g.id==='follow-through').rows[0].id);assert.equal((await request(ca,a,'/api/chat/business',{body:{installationId:b.id}})).status,405);foreign=true;assert.equal((await request(ca,a,'/api/chat/business')).status,503);}finally{await ca?.close();await cb?.close();}
}));
test('explicit injected sheet reader works without provider defaults; absent business source is honestly empty',()=>temporary(async root=>{
 const f=fixture(root,'sheets');let reads=0;const b={...binding(f,root),enabled:['trackers'],trackers:[{kind:'bill',id:'example-sheet-id'}]};let core;
 try{core=await startCoreService({...options(f),sourceOptions:{binding:b,admitRoot:()=>true,readSheet:async req=>{reads++;return{account:b.account,spreadsheetId:req.spreadsheetId,rows:[['header'],['row','123456789abc','Example vendor','Office services','2026-01-01','','$25.00','Recorded']]};}}});const result=await request(core,f,'/api/chat/business');assert.equal(result.status,200);assert.equal(reads,1);assert.equal(result.value.office.items[0].title,'Office services');await core.close();core=await startCoreService(options(f));const disconnected=await request(core,f,'/api/chat/business/insights');assert.equal(disconnected.status,200);assert.equal(disconnected.value.coverage.sourceAvailable,false);assert(disconnected.value.groups.every(g=>g.rows.length===0));}finally{await core?.close();}
}));
test('connection route uses only assigned catalog/routine reader and explicit settings operators',()=>temporary(async root=>{
 const f=fixture(root,'assigned');let reads=0;const agent='routine-partner';const config={agentBindings:{routines:{actor:agent,label:'Routine partner',canConfigure:true}},routineCatalog:{definitions:[{id:'daily',label:'Daily preparation',jobIds:['daily-job'],enabledWhen:'all'}],sourceId:'routine-source'},connections:{approvedSources:[{id:'routine-source',label:'Assigned routine catalog',cardTypes:['routines'],options:[{id:'primary',label:'Assigned jobs'}],}],agentBindings:{'routine-source':{actor:agent,label:'Routine partner',canConfigure:true,cardTypes:['routines'],optionIds:['primary']}},defaults:[{typeId:'routines',sourceId:'routine-source',optionId:'primary',enabled:true,refreshSeconds:60}]}};let core;
 try{core=await startCoreService({...options(f),coreOptions:config,settingsOperators:[agent],routineJobsReader:async req=>{assert.equal(req.installationId,f.id);reads++;return{complete:true,total:1,observedAt:new Date().toISOString(),jobs:[{id:'daily-job',enabled:true,lastRunStatus:'ok'}]};}});assert.equal((await request(core,f,'/api/chat/portal-settings',{actor:agent})).value.canEdit,true);const result=await request(core,f,'/api/chat/portal-settings?section=connections',{actor:agent});assert.equal(result.status,200);assert.equal(result.value.schema,'portal-connections.v1');assert.equal(result.value.bindings.find(row=>row.typeId==='routines').status,'connected');assert(reads>0);assert.equal((await request(core,f,'/api/chat/business',{actor:agent})).status,403);assert.equal((await request(core,f,'/api/chat/portal-settings?section=connections',{actor:'foreign'})).status,403);}finally{await core?.close();}
 const no=fixture(root,'unassigned');await assert.rejects(startCoreService({...options(no),settingsOperators:['unknown']}),/settings_operators/);await assert.rejects(startCoreService({...options(no),coreOptions:{routineCatalog:{definitions:[],binary:'/unapproved/runtime'}}}),/injected_routine/);await assert.rejects(startCoreService({...options(no),coreOptions:{connectionOperator:{rpcModule:'/unapproved/module'}}}),/core_options/);
}));
test('rich board sources call only a fixed assigned business actor and preserve no-numeric-KPI matter content',()=>temporary(async root=>{
 const f=fixture(root,'insight-board');let reads=0;const configured={...options(f),coreOptions:{businessInsights:{sourceActor:f.owner,mappings:{'operating-partner':'follow-through','issues-recovery':'review'},approvedLinkOrigins:[]}},businessSnapshotReader:async({installationId,actor})=>{assert.equal(actor,f.owner);reads++;return{installationId,actor,business:{available:true,office:{items:[{id:'request/original',kind:'request',insightEvidence:businessImpact(),title:'Review the saved business request',summary:'The response is ready, not a completed service.',status:'response_ready',observedAt:'2026-01-01T12:00:00Z',assignedTo:'Office partner',next:'Check the original response.',recordHref:'/talk'}],sources:[]}}};}};let core;
 try{core=await startCoreService(configured);assert.equal((await request(core,f,'/api/chat/widget-board',{actor:'foreign'})).status,403);assert.equal(reads,0);const board=await request(core,f,'/api/chat/widget-board');assert.equal(board.status,200);const card=board.value.widgets.find(w=>w.typeId==='operating-partner');assert.equal(card.metric.value,null);assert.equal(card.insightGroup.rows[0].title,'Review the saved business request');assert.equal(card.insightGroup.rows[0].sourceDate,'2026-01-01T12:00:00Z');assert.equal(card.insightGroup.rows[0].evidence.businessOutcomeVerified,false);assert(reads>0);}finally{await core?.close();}
 const other=fixture(root,'foreign-insight');await assert.rejects(startCoreService({...options(other),coreOptions:{businessInsights:{sourceActor:f.owner,mappings:{'operating-partner':'follow-through'}}},businessSnapshotReader:configured.businessSnapshotReader}),/assigned_business_insight_actor/);
}));

test('business API retains source history while owner insights cannot request operator work through a query flag',()=>temporary(async root=>{
 const f=fixture(root,'audience');const original={id:'request/original',kind:'request',title:'An unclassified saved request',summary:'Audience remains unknown.',status:'failed',observedAt:'2026-01-01T12:00:00Z',responsibility:{role:'operator',basis:'server-bound-assistant-request',label:'Bound partner'},audienceReview:{state:'unclassified',basis:'request-purpose-not-established'},requestReference:{requestId:'original',conversationId:'original-conversation',turnId:'original-turn',createdAt:'2026-01-01T12:00:00Z',originalStatus:'failed'}};let core;
 try{core=await startCoreService({...options(f),businessSnapshotReader:async({installationId,actor})=>({installationId,actor,business:{available:true,current:false,coverage:'Retained assigned-source history only.',work:[],documents:[],upcoming:[],office:{items:[original],sources:[]}}})});const history=await request(core,f,'/api/chat/business');assert.equal(history.status,200);assert.equal(history.value.office.items[0].requestReference.requestId,'original');assert.equal(history.value.office.items[0].status,'failed');for(const path of ['/api/chat/business/insights','/api/chat/business/insights?includeOperatorWork=true']){const response=await request(core,f,path);assert.equal(response.status,200);assert.equal(response.value.groups.flatMap(group=>group.rows).length,0);assert.equal('operatorWork'in response.value,false);}}finally{await core?.close();}
}));
