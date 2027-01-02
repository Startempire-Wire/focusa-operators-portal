#!/usr/bin/env node
import{readSystemNetwork}from'../../server/system-network-http.mjs';
import{createWorkforceService,handleWorkforceHttp}from'../../server/workforce-service.mjs';
/** Dedicated local core, not the legacy chat server or a production edge. Node built-ins only. */
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {appendFileSync,closeSync,existsSync,lstatSync,mkdirSync,openSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {dirname,isAbsolute,join,parse,resolve,sep} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {doctor as bundleDoctor,readManifest} from './portal-setup.mjs';
import {loadFrontendArtifact} from './frontend-build.mjs';
import {createPortalSettingsStore,portalActorScope} from '../../server/portal-settings.mjs';
import {portalSettingsHttp} from '../../server/portal-settings-http.mjs';
import {createPortalManifestReader} from '../../server/portal-manifest-reader.mjs';
import {createPortalCoreRuntime} from '../../server/portal-core-runtime.mjs';
import {createScopedReportReader} from '../../server/scoped-report-reader.mjs';
import {readPublishedReports} from '../../server/published-report-card-reader.mjs';
import {verifyBusinessSourceRoot} from '../../server/portable-business-sources.mjs';
import {createBusinessRecordsReader} from '../../server/business-records-view.mjs';
import {createPortableBusinessFeed} from '../../server/portable-business-feed.mjs';
import {portalDisplayName} from '../../shared/portal-guide.mjs';
import {buildBusinessInsights} from '../../server/business-insights.mjs';
import {portalConnectionsHttp} from '../../server/portal-connections-http.mjs';
import {validateBusinessSourceBinding} from '../../server/business-source-bindings.mjs';
const fail=code=>{throw Object.assign(Error(code),{code});};
const json=value=>JSON.stringify(value,null,2)+'\n';
const stateFingerprint=config=>createHash('sha256').update(JSON.stringify({installationId:config.manifest.installationId,stateRoot:config.target,manifestFingerprint:config.manifestFingerprint})).digest('hex');
const below=(path,parent)=>path===parent||path.startsWith(parent+sep);
function cleanPath(path){if(typeof path!=='string'||!isAbsolute(path)||resolve(path)!==path)fail('absolute_canonical_path_required');let current=parse(path).root;for(const part of path.slice(current.length).split(sep).filter(Boolean)){current=join(current,part);try{if(lstatSync(current).isSymbolicLink())fail('symlink_path_refused');}catch(error){if(error.code!=='ENOENT')throw error;}}return path;}
function boundedJson(path,max=16000){cleanPath(path);const stat=lstatSync(path);if(!stat.isFile()||stat.size>max)fail('bounded_regular_json_required');try{return JSON.parse(readFileSync(path,'utf8'));}catch{fail('invalid_private_json');}}
function privateMode(path){if(process.platform==='win32')fail('posix_private_state_required');if((lstatSync(path).mode&0o077)!==0)fail('private_state_permissions_required');}
function validOrigin(origin,manifest){try{const url=new URL(origin);return url.origin===origin&&url.protocol==='https:'&&!url.username&&!url.password&&url.hostname===manifest.hostname&&url.port==='';}catch{return false;}}
function secretValid(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{64,512}$/.test(value);}
function sameSecret(a,b){if(typeof a!=='string')return false;const left=Buffer.from(a),right=Buffer.from(b);return left.length===right.length&&timingSafeEqual(left,right);}
function inspectInstallation({bundleDirectory,stateRoot,origin,port,bridgeSecret}){
 const bundle=cleanPath(bundleDirectory),target=cleanPath(stateRoot),status=bundleDoctor(bundle),manifest=readManifest(join(bundle,'manifest.private.json'));
 if(!secretValid(bridgeSecret))fail('protected_long_bridge_secret_required');if(!validOrigin(origin,manifest))fail('origin_must_match_manifest_hostname');if(!Number.isInteger(port)||port<0||port>65535)fail('invalid_loopback_port');
 if(below(target,bundle)||below(bundle,target)||[parse(target).root,resolve(homedir()),resolve(process.cwd())].includes(target)||['/bin','/boot','/dev','/etc','/lib','/lib64','/proc','/root','/run','/sbin','/sys','/usr','/var'].some(p=>below(target,p)))fail('unsafe_or_shared_state_root');
 const parent=dirname(target);if(!existsSync(parent)||!lstatSync(parent).isDirectory())fail('existing_state_parent_required');
 return {bundle,target,manifest,manifestFingerprint:status.manifestFingerprint};
}
function claimState(config){
 const {target,manifest,manifestFingerprint,origin}=config,marker={schemaVersion:1,installationId:manifest.installationId,manifestFingerprint,origin};
 if(existsSync(target)){
  if(!lstatSync(target).isDirectory())fail('private_state_directory_required');privateMode(target);
  if(!existsSync(join(target,'installation.private.json')))fail('unrecognized_existing_state_refused');
  if(JSON.stringify(boundedJson(join(target,'installation.private.json')))!==JSON.stringify(marker))fail('state_installation_mismatch');
  const allowed=new Set(['installation.private.json','core.lock.private.json','cms.sqlite','cms.sqlite-wal','cms.sqlite-shm','board.sqlite','board.sqlite-wal','board.sqlite-shm','logs']);
  for(const name of readdirSync(target)){if(!allowed.has(name))fail('unexpected_state_entry_refused');cleanPath(join(target,name));privateMode(join(target,name));}
 }else{mkdirSync(target,{mode:0o700});writeFileSync(join(target,'installation.private.json'),json(marker),{mode:0o600,flag:'wx'});}
 const logs=join(target,'logs');if(!existsSync(logs))mkdirSync(logs,{mode:0o700});if(!lstatSync(logs).isDirectory())fail('private_log_directory_required');privateMode(logs);
 for(const name of readdirSync(logs)){if(name!=='requests.private.jsonl')fail('unexpected_log_entry_refused');cleanPath(join(logs,name));if(!lstatSync(join(logs,name)).isFile())fail('regular_log_file_required');privateMode(join(logs,name));}
 const lock=join(target,'core.lock.private.json');let lockFd;try{lockFd=openSync(lock,'wx',0o600);}catch{fail('core_state_in_use_or_unclean');}
 writeFileSync(lockFd,json({schemaVersion:1,installationId:manifest.installationId,pid:process.pid,startedAt:new Date().toISOString()}));closeSync(lockFd);
 for(const name of ['cms.sqlite','board.sqlite']){const path=join(target,name);if(!existsSync(path)){const fd=openSync(path,'wx',0o600);closeSync(fd);}if(!lstatSync(path).isFile())fail('regular_core_database_required');privateMode(path);}
 return {lock,logPath:join(logs,'requests.private.jsonl')};
}
const paths=new Map([['/api/chat/technical/network-capabilities','network-capabilities'],['/api/chat/office-status','office-status'],['/api/chat/context','office-context'],['/api/chat/notifications','notifications'],['/api/chat/calendar/settings','calendar-settings'],['/api/chat/calendar/share','calendar-settings'],['/api/chat/calendar','calendar'],['/api/chat/evidence','evidence'],['/api/chat/reports','reports'],['/api/chat/workforce','workforce'],['/api/chat/business','business'],['/api/chat/business/insights','insights'],['/api/chat/predictions','predictions'],['/api/chat/portal-events','live'],['/api/chat/technical/network','network'],['/api/core/health','health'],['/api/chat/portal-settings','settings'],['/api/chat/portal-manifest','manifest'],['/manifest.webmanifest','manifest'],['/api/chat/widget-board','board'],['/api/chat/widget-board/events','board-events'],['/api/core/sources','sources'],['/api/core/shutdown','shutdown']]);

/** Source options are trusted server injection only. No providers, credentials or installed-account fallback. */
export async function startCoreService({bundleDirectory,stateRoot,origin,port=0,bridgeSecret,sourceOptions=null,reportOptions=null,readWidgetSnapshot=null,financeBinding=null,financeFactory=null,coreOptions=null,networkSnapshotReader=null,predictionReader=null,evidenceReader=null,readBusinessRevision=null,businessSnapshotReader=null,workforceDispatch=null,workforceSupplementalActivityReader=null,workforceResourcesReader=null,workforceDiagnosticsReader=null,workforceContextReader=null,workforceContextResolver=null,workforceReadinessReader=null,sourceLinkOrigins=[],assistantLink=null,routineJobsReader=null,operatorDispatch=null,operatorRecovery=null,settingsOperators=[],frontendDirectory=null,frontendManifestSha256=null,calendarReader=null,calendarConfigurationFactory=null,notificationFactory=null,subscribeDeployment=null,closeDeployment=null}={}){
 if(notificationFactory!==null&&typeof notificationFactory!=='function')fail('explicit_notification_factory_required');
 if(subscribeDeployment!==null&&typeof subscribeDeployment!=='function')fail('explicit_deployment_subscriber_required');if(closeDeployment!==null&&typeof closeDeployment!=='function')fail('explicit_deployment_disposer_required');
 const inspected=inspectInstallation({bundleDirectory,stateRoot,origin,port,bridgeSecret}),config={...inspected,origin},m=config.manifest,owners=[...m.access.ownerActors],readers=[...m.access.viewerActors],actors=new Set([...owners,...readers]);
 if(frontendDirectory===null&&frontendManifestSha256!==null)fail('frontend_hash_without_artifact');
 const frontend=frontendDirectory===null?null:loadFrontendArtifact(frontendDirectory);if(frontend&&(!/^[a-f0-9]{64}$/.test(frontendManifestSha256??'')||frontend.manifestSha256!==frontendManifestSha256))fail('reviewed_frontend_manifest_hash_required');if(frontend&&frontend.manifest.bundleFingerprint!==config.manifestFingerprint)fail('frontend_installation_mismatch');
 let options={binding:null};
 if(sourceOptions!==null){if(!sourceOptions||typeof sourceOptions!=='object'||Array.isArray(sourceOptions)||Object.keys(sourceOptions).some(k=>!['binding','now','admitRoot','readJson','readRequests','listFiles','readSheet'].includes(k)))fail('unsupported_source_options');const binding=validateBusinessSourceBinding(sourceOptions.binding);if(binding.installationId!==m.installationId||!owners.includes(binding.requestActor)||binding.readActors.some(a=>!actors.has(a)))fail('source_installation_scope_mismatch');if(sourceOptions.readSheet!==undefined&&typeof sourceOptions.readSheet!=='function')fail('explicit_sheet_reader_required');options={...sourceOptions,binding};}
 let reportBinding=null;
 if(reportOptions!==null){if(!reportOptions||typeof reportOptions!=='object'||Array.isArray(reportOptions)||Object.keys(reportOptions).some(key=>!['binding','now'].includes(key))||reportOptions.now!==undefined&&typeof reportOptions.now!=='function')fail('unsupported_report_options');reportBinding=validateBusinessSourceBinding(reportOptions.binding);if(reportBinding.installationId!==m.installationId||!owners.includes(reportBinding.requestActor)||reportBinding.readActors.some(actor=>!actors.has(actor)))fail('report_installation_scope_mismatch');}
 if(readBusinessRevision!==null&&typeof readBusinessRevision!=='function')fail('explicit_business_revision_reader_required');
 for(const reader of [businessSnapshotReader,routineJobsReader,operatorDispatch])if(reader!==null&&typeof reader!=='function')fail('explicit_business_adapter_required');
 if(!Array.isArray(sourceLinkOrigins)||sourceLinkOrigins.length>20||sourceLinkOrigins.some(value=>{try{const u=new URL(value);return u.protocol!=='https:'||u.origin!==value||u.username||u.password;}catch{return true;}}))fail('explicit_source_link_origins_required');
 // Optional private chat handoff, scoped to this office and one owner.
 let alternate=null;
 if(assistantLink!==null){
  let target;try{target=new URL(assistantLink.url);}catch{fail('invalid_assistant_link');}
  if(assistantLink.installationId!==m.installationId||!owners.includes(assistantLink.actor)||target.protocol!=='https:'||target.username||target.password||target.search||target.hash||target.href.length>300||target.href!==assistantLink.url)fail('invalid_assistant_link');
  alternate={actor:assistantLink.actor,url:target.href};
 }
 const extra=coreOptions===null?{}:structuredClone(coreOptions);
 if(!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).some(key=>!['agentBindings','widgetSources','officeCardSources','routineCatalog','connections','businessOutlook','businessInsights','network','predictions'].includes(key)))fail('explicit_core_options_required');
 const token=value=>typeof value==='string'&&/^[-A-Za-z0-9@._+]{1,120}$/.test(value);
 if(extra.agentBindings!==undefined&&(!extra.agentBindings||typeof extra.agentBindings!=='object'||Array.isArray(extra.agentBindings)))fail('invalid_agent_bindings');
 for(const binding of Object.values(extra.agentBindings??{})){if(!token(binding?.actor))fail('invalid_agent_binding_actor');actors.add(binding.actor);}
 for(const source of extra.officeCardSources??[]){const binding=validateBusinessSourceBinding(source?.binding);if(binding.installationId!==m.installationId||!owners.includes(binding.requestActor)||binding.readActors.some(actor=>!actors.has(actor)))fail('office_card_installation_scope_mismatch');}
 if(extra.businessInsights){if(!owners.includes(extra.businessInsights.sourceActor)&&!readers.includes(extra.businessInsights.sourceActor))fail('explicit_assigned_business_insight_actor_required');}
 if(extra.routineCatalog){if(extra.routineCatalog.binary||extra.routineCatalog.nativeStore||typeof routineJobsReader!=='function')fail('explicit_injected_routine_reader_required');}
 else if(routineJobsReader!==null)fail('routine_reader_without_assigned_catalog');
 if(extra.connections){if(extra.connections.agentBindings===undefined)extra.connections.agentBindings={};if(!extra.connections.agentBindings||typeof extra.connections.agentBindings!=='object'||Array.isArray(extra.connections.agentBindings))fail('explicit_connection_agents_required');for(const binding of Object.values(extra.connections.agentBindings)){if(!token(binding?.actor))fail('invalid_connection_actor');actors.add(binding.actor);}}
 else if(operatorDispatch!==null&&operatorRecovery===null)fail('operator_dispatch_without_connections');
 if(!Array.isArray(settingsOperators)||settingsOperators.length>30||settingsOperators.some(actor=>!token(actor)||!actors.has(actor)))fail('explicit_assigned_settings_operators_required');
 if(extra.predictions!==undefined){const p=extra.predictions;if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(key=>!['scope','authors','outcomeActors','sourceActor'].includes(key)))fail('explicit_prediction_options_required');if(p.authors!==undefined&&(!p.authors||typeof p.authors!=='object'||Array.isArray(p.authors))||p.outcomeActors!==undefined&&!Array.isArray(p.outcomeActors))fail('invalid_prediction_actors');for(const actor of [...Object.keys(p.authors??{}),...(p.outcomeActors??[])]){if(!token(actor))fail('invalid_prediction_actor');actors.add(actor);}if(predictionReader!==null&&(!predictionReader||!token(p.sourceActor)||typeof predictionReader.recent!=='function'))fail('approved_prediction_reader_required');}
 else if(predictionReader!==null)fail('prediction_reader_without_explicit_scope');
 if(extra.network!==undefined){const n=extra.network;if(!n||typeof n!=='object'||Array.isArray(n)||Object.keys(n).some(key=>!['adminActors','allowedDeviceIds','deviceAssignments','agentAssignments','serviceLinks','staleAfterMs'].includes(key))||!Array.isArray(n.adminActors)||!n.adminActors.length||!Array.isArray(n.allowedDeviceIds)||!n.allowedDeviceIds.length||n.adminActors.some(a=>!token(a))||typeof networkSnapshotReader!=='function')fail('explicit_assigned_network_reader_required');for(const actor of n.adminActors)actors.add(actor);}
 else if(networkSnapshotReader!==null)fail('network_reader_without_explicit_assignment');
 if(operatorRecovery!==null&&(!operatorRecovery||typeof operatorRecovery!=='object'||Array.isArray(operatorRecovery)||!Array.isArray(operatorRecovery.functions)||typeof operatorRecovery.invoke!=='function'||operatorRecovery.functions.some(fn=>!actors.has(fn?.assignedActor))||operatorRecovery.technicalActors!==undefined&&!Array.isArray(operatorRecovery.technicalActors)||(operatorRecovery.technicalActors??[]).some(actor=>!actors.has(actor))))fail('explicit_existing_recovery_assignment_required');
 const predictionActors=new Set([...owners,...readers,...Object.keys(extra.predictions?.authors??{}),...(extra.predictions?.outcomeActors??[])]),networkActors=new Set(extra.network?.adminActors??[]);
 const state=claimState(config);let cmsDb,boardDb,core,server,closed=false,closePromise;
 const bootId=randomUUID();
 function audit(route,method,status){appendFileSync(state.logPath,JSON.stringify({at:new Date().toISOString(),installationId:m.installationId,bootId,requestId:randomUUID(),route,method:['GET','POST'].includes(method)?method:'other',status})+'\n',{mode:0o600});}
 try{
  cmsDb=new DatabaseSync(join(config.target,'cms.sqlite'));boardDb=new DatabaseSync(join(config.target,'board.sqlite'));
  const defaults=boundedJson(join(config.bundle,'public/portal-profile.json'),400000),settings=createPortalSettingsStore({db:cmsDb,installationId:m.installationId,owners,readers,operators:settingsOperators,defaults}),manifest=createPortalManifestReader({installationId:m.installationId,allowedActors:[...actors],readSettings:actor=>settings.read(actor)}),feed=createPortableBusinessFeed(options);
  const readBusiness=async actor=>{if(!owners.includes(actor)&&!readers.includes(actor))throw Object.assign(Error('Business records are not available for this account.'),{status:403});if(!businessSnapshotReader)return feed.read(actor);const result=await businessSnapshotReader({installationId:m.installationId,actor});if(result?.installationId!==m.installationId||result.actor!==actor||result.business?.installationId&&result.business.installationId!==m.installationId||!result.business||typeof result.business!=='object'||Array.isArray(result.business))throw Object.assign(Error('The business source did not confirm this office.'),{status:503});return result.business;};
  const workforce=workforceDispatch?createWorkforceService({installationId:m.installationId,canAssign:actor=>owners.includes(actor)||settingsOperators.includes(actor),dispatch:workforceDispatch,readSupplementalActivity:workforceSupplementalActivityReader,readResources:workforceResourcesReader,readDiagnostics:workforceDiagnosticsReader,readContexts:workforceContextReader,resolveContext:workforceContextResolver,readReadiness:workforceReadinessReader}):null;
  const businessRecords=createBusinessRecordsReader({installationId:m.installationId,canRead:actor=>owners.includes(actor)||readers.includes(actor),read:readBusiness,
    readActivity:workforceSupplementalActivityReader?async context=>{
      if(!owners.includes(context.actor))throw Error('Owner activity only');
      return workforceSupplementalActivityReader(context);
    }:null});
  const reports=reportBinding?createScopedReportReader({installationId:m.installationId,canRead:actor=>(owners.includes(actor)||readers.includes(actor))&&reportBinding.readActors.includes(actor),read:({actor,id,method})=>{try{if(verifyBusinessSourceRoot(reportBinding)!==true)throw Error('Report root scope mismatch');}catch{return{status:503,body:{error:'The assigned report library could not be checked.'}};}return readPublishedReports({root:reportBinding.root,account:reportBinding.account,allowedActors:reportBinding.readActors,actor,id,method,...reportOptions.now?{now:reportOptions.now}:{}});}}):null;
  if(financeFactory!==null){
   if(financeBinding!==null||typeof financeFactory!=='function')fail('invalid_finance_factory');
   financeBinding=financeFactory({db:boardDb,installationId:m.installationId});
   if(!financeBinding)fail('missing_finance_binding');
  }
  core=createPortalCoreRuntime({subscribeDeployment,db:boardDb,config:{installationId:m.installationId,owners,readers,...extra},origin,readWidgetSnapshot,financeBinding,readReports:reports?request=>reports.read(request):null,readBusinessSnapshot:readBusiness,networkSnapshotReader,predictionReader,evidenceReader,calendarReader,calendarConfigurationFactory,notificationFactory,routineJobsReader,operatorDispatch,operatorRecovery,readBusinessRevision:readBusinessRevision??(()=>null),readSettingsRevision:actor=>{try{return settings.read(actor).revision;}catch{return null;}}});
  async function close(){if(closePromise)return closePromise;closePromise=(async()=>{closed=true;core.close();closeDeployment?.();feed.close();if(server?.listening){server.closeIdleConnections();await new Promise(resolve=>server.close(resolve));}cmsDb.close();boardDb.close();unlinkSync(state.lock);return {status:'core-stopped',installationId:m.installationId,bootId};})();return closePromise;}
  function send(res,status,value,type='application/json'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
  server=http.createServer(async(req,res)=>{
   let path;try{path=new URL(req.url,origin).pathname;}catch{path='';}const reportMatch=path.match(/^\/api\/chat\/reports\/([a-f0-9]{32})$/);const route=paths.get(path)??(reportMatch?'report-body':frontend?'frontend':'unknown');res.once('finish',()=>{try{audit(route,req.method,res.statusCode);}catch{void close();}});
   if(closed)return send(res,503,{error:'The local office core is stopping.'});
   const actor=req.headers['x-portal-actor'];if(!sameSecret(req.headers['x-portal-bridge-secret'],bridgeSecret)||typeof actor!=='string'||!actors.has(actor))return send(res,403,{error:'This local office core is not available for this request.'});
   const expectedActorScope=req.headers['x-portal-expected-actor-scope'];if(expectedActorScope!==undefined&&(typeof expectedActorScope!=='string'||!/^[a-f0-9]{64}$/.test(expectedActorScope)||expectedActorScope!==portalActorScope({installationId:m.installationId,actor})))return send(res,409,{code:'actor_scope_mismatch',error:'The signed-in actor changed. No operation was forwarded.'});
   if(route==='frontend'){
    if(!owners.includes(actor)&&!readers.includes(actor))return send(res,403,{error:'This office page is not available for this account.'});
    if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'Office pages can only be read.'});
    let decoded;try{decoded=decodeURIComponent(path);}catch{return send(res,404,{error:'This office page is not available.'});}
    if(decoded.includes('\\')||decoded.includes('\0')||decoded.split('/').includes('..')||decoded.startsWith('/api/'))return send(res,404,{error:'This office page is not available.'});
    let name=decoded.replace(/^\//,'');if(!Object.hasOwn(frontend.manifest.files,name)){if(!frontend.manifest.routes.includes(decoded))return send(res,404,{error:'This office page is not available.'});name=Object.hasOwn(frontend.manifest.files,name+'.html')?name+'.html':'index.html';}
    try{const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};const suffix=name.slice(name.lastIndexOf('.')),bytes=readFileSync(cleanPath(join(frontend.site,name))),expected=frontend.manifest.files[name];if(!expected||bytes.length!==expected.bytes||createHash('sha256').update(bytes).digest('hex')!==expected.sha256)return send(res,503,{error:'This approved office file needs checking.'});res.writeHead(200,{'Content-Type':types[suffix]??'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'});return res.end(req.method==='HEAD'?undefined:bytes);}catch{return send(res,503,{error:'This approved office file could not be read.'});}
   }
   if(!paths.has(path)&&!reportMatch)return send(res,404,{error:'This core endpoint is not available.'});
   if(req.method!=='GET'&&req.method!=='POST')return send(res,405,{error:'This action is not available.'});
   if(req.method==='POST'&&req.headers.origin!==origin)return send(res,403,{error:'Open the assigned office before making changes.'});
   try{
    if(route==='settings'){if(new URL(req.url,origin).searchParams.get('section')==='recovery'){if(!core.recoveryHttp)return send(res,503,{error:'Technical recovery functions are not configured for this office.'});return await core.recoveryHttp.handle(req,res,actor);}if(new URL(req.url,origin).searchParams.get('section')==='connections'){if(!core.connections)return send(res,503,{error:'Business connections are not configured for this office.'});return await core.connections.handle(req,res,actor);}return await portalSettingsHttp(req,res,settings,actor,origin);}
    if(route==='board'||route==='board-events')return await core.board.handle(req,res,actor);
    if(route==='calendar-settings'){if(!core.calendarSettings)return send(res,503,{error:'Calendar configuration is not connected for this office.'});return await core.calendarSettings.handle(req,res,actor);}
    if(route==='calendar'){if(!core.calendar)return send(res,503,{error:'Calendar is not connected for this office.'});return await core.calendar.handle(req,res,actor);}
    if(route==='notifications'){if(!core.notificationsHttp)return send(res,503,{error:'Business updates are not connected for this office.'});return await core.notificationsHttp.handle(req,res,actor);}
    if(route==='workforce'){const result=await handleWorkforceHttp({req,url:new URL(req.url,origin),service:workforce,actor});return send(res,result.status,result.body);}
    if(route==='evidence'){if(!core.evidence)return send(res,503,{error:'Evidence is not connected for this office.'});return await core.evidence.handle(req,res,actor);}
    if(route==='predictions'){if(!core.predictions)return send(res,503,{error:'Forecast history is not configured for this office.'});return await core.predictions.handle(req,res,actor);}
    if(route==='live'){if(req.method!=='GET')return send(res,405,{error:'Office updates can only be read.'});if(!core.store.canRead(actor)&&core.recovery?.canRead(actor)!==true)return send(res,403,{error:'Office updates are not available for this account.'});if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Open the assigned private office for updates.'});if(!core.live.open(req,res,actor))return send(res,429,{error:'Close another office window before opening more updates.'});return;}
    if(route==='network-capabilities'){const result=await readSystemNetwork({network:core.network,installationId:m.installationId,actor,surface:req.headers['x-portal-surface'],method:req.method,path});return send(res,result.status,result.body);}
    if(route==='network'){if(req.method!=='GET')return send(res,405,{error:'Computer records can only be read.'});if(!core.network)return send(res,503,{error:'No private computer assignment is configured.'});if(!networkActors.has(actor))return send(res,403,{error:'Computer records are not available for this account.'});return send(res,200,await core.network.read(actor));}
    if(route==='shutdown'){if(req.method!=='POST'||!owners.includes(actor))return send(res,403,{error:'Only the assigned owner can stop this local core.'});send(res,200,{status:'core-stopping',installationId:m.installationId,bootId});setImmediate(()=>void close());return;}
    if(req.method!=='GET')return send(res,405,{error:'This page can only be read.'});
    if(route==='office-status'||route==='office-context'){
     if(!owners.includes(actor)&&!readers.includes(actor))return send(res,403,{error:'Only assigned office accounts can read this view.'});
     if(route==='office-context')return send(res,200,{checkedAt:new Date().toISOString(),actionCoverage:'unavailable',gatewayResponding:null,conversations:null,chatConnected:false});
     return send(res,200,{status:'core-ready',installationId:m.installationId,actorScope:portalActorScope({installationId:m.installationId,actor}),
      capabilities:{network:{canRead:!!core.network&&networkActors.has(actor)},...(alternate?.actor===actor?{assistantLink:alternate.url}:{}),office:{
       reports:!!reports&&reportBinding.readActors.includes(actor),evidence:!!core.evidence,predictions:!!core.predictions&&predictionActors.has(actor),
       chat:false,records:!!options.binding||!!businessSnapshotReader,connections:!!core.connections,
       calendar:!!core.calendar&&core.store.canRead(actor)&&core.calendarSource.canRead(actor),
       workforce:!!workforceSupplementalActivityReader&&owners.includes(actor)
      }}});
    }
    if(route==='health')return send(res,200,{status:'core-ready',installationId:m.installationId,actorScope:portalActorScope({installationId:m.installationId,actor}),manifestFingerprint:config.manifestFingerprint,stateFingerprint:stateFingerprint(config),bootId,pid:process.pid,host:'127.0.0.1',origin,capabilities:{settings:true,board:true,manifest:true,notifications:{configured:!!core.notifications,canRead:(()=>{try{return !!core.notifications?.preferences(actor);}catch{return false;}})(),sourceAcceptance:'not-tested-by-health'},recovery:{configured:!!core.recovery,canRead:core.recovery?.canRead(actor)===true,registeredFunctions:core.recovery?.canRead(actor)?core.recovery.read(actor).functions.length:null,watch:'explicit-existing-watch-invocation-only',functionAcceptance:'not-tested-by-health'},sources:options.binding?'explicitly-configured':'disconnected',calendar:{configured:!!core.calendar,canRead:!!core.calendar&&core.store.canRead(actor)&&core.calendarSource.canRead(actor),sourceAcceptance:'not-tested-by-health'},predictions:{configured:!!core.predictions,canRead:!!core.predictions&&predictionActors.has(actor),sourceReaderConfigured:!!predictionReader},network:{configured:!!core.network,canRead:!!core.network&&networkActors.has(actor),readerConfigured:!!networkSnapshotReader},liveEvents:{configured:true,canRead:core.store.canRead(actor)},frontend:{configured:!!frontend,coreCommit:frontend?.manifest.coreCommit??null,manifestSha256:frontend?.manifestSha256??null,browserAcceptance:'not-tested'}},businessAcceptance:'not-tested',productionDeployment:false});
    if(route==='manifest')return send(res,200,(await manifest.read(actor)).manifest,'application/manifest+json');
    if(route==='reports'||route==='report-body'){if(!reports)return send(res,503,{error:'The report library is not connected for this office.'});const result=await reports.read({actor,id:reportMatch?.[1]??null,method:req.method});return send(res,result.status,result.body);}
    if(route==='business')return send(res,200,await businessRecords.read(actor));
    if(route==='sources')return send(res,200,await readBusiness(actor));
    if(route==='insights')return send(res,200,{...buildBusinessInsights({installationId:m.installationId,sourceInstallationId:m.installationId,business:await readBusiness(actor),approvedLinkOrigins:sourceLinkOrigins}),approvedLinkOrigins:sourceLinkOrigins});
   }catch(error){return send(res,[400,403,404,409,503].includes(error?.status)?error.status:500,{error:'The local core request could not be completed. Keep the original request for checking.'});}
  });
  server.requestTimeout=10000;server.headersTimeout=5000;server.keepAliveTimeout=1000;server.maxHeadersCount=30;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
  return {installationId:m.installationId,host:'127.0.0.1',port:server.address().port,origin,bootId,manifestFingerprint:config.manifestFingerprint,close};
 }catch(error){try{core?.close();server?.closeAllConnections();server?.close();cmsDb?.close();boardDb?.close();}finally{if(existsSync(state.lock))unlinkSync(state.lock);}throw error;}
}
export async function probeCore({bundleDirectory,stateRoot,origin,port,bridgeSecret,actor,stop=false}){
 const config=inspectInstallation({bundleDirectory,stateRoot,origin,port,bridgeSecret});if(port===0)fail('running_port_required');if(![...config.manifest.access.ownerActors,...config.manifest.access.viewerActors].includes(actor))fail('assigned_actor_required');
 const root='http://127.0.0.1:'+port,headers={'x-portal-bridge-secret':bridgeSecret,'x-portal-actor':actor};
 async function get(path){const response=await fetch(root+path,{headers,signal:AbortSignal.timeout(4000),redirect:'error'});if(response.status!==200||!response.headers.get('cache-control')?.includes('no-store'))fail('core_read_probe_failed');return response.json();}
 const health=await get('/api/core/health');if(health.installationId!==config.manifest.installationId||health.manifestFingerprint!==config.manifestFingerprint||health.stateFingerprint!==stateFingerprint(config)||health.origin!==origin||health.host!=='127.0.0.1')fail('running_core_identity_mismatch');
 if(stop){if(!config.manifest.access.ownerActors.includes(actor))fail('owner_required_to_stop');const response=await fetch(root+'/api/core/shutdown',{method:'POST',headers:{...headers,origin},signal:AbortSignal.timeout(4000),redirect:'error'});if(response.status!==200)fail('core_stop_request_failed');return {status:'stop-request-accepted',installationId:health.installationId,bootId:health.bootId,processExitVerified:false};}
 const settings=await get('/api/chat/portal-settings'),board=await get('/api/chat/widget-board'),manifest=await get('/api/chat/portal-manifest'),sources=await get('/api/core/sources');if(manifest.name!==portalDisplayName(settings.settings)||!Array.isArray(board.widgets)||typeof sources.available!=='boolean')fail('core_surface_probe_failed');
 const optional={frontend:health.capabilities.frontend?.configured?'configured-not-render-tested':'not-connected',predictions:health.capabilities.predictions?.configured?health.capabilities.predictions.canRead?'checked':'not-in-actor-scope':'not-connected',network:health.capabilities.network?.configured?health.capabilities.network.canRead?'checked':'not-in-actor-scope':'not-connected',liveEvents:health.capabilities.liveEvents?.canRead?'configured-not-stream-tested':'not-in-actor-scope'};
 if(health.capabilities.frontend?.configured){const response=await fetch(root+'/today',{headers,signal:AbortSignal.timeout(4000),redirect:'error'});if(response.status!==200||!response.headers.get('content-type')?.includes('text/html')||!response.headers.get('cache-control')?.includes('no-store'))fail('frontend_html_probe_failed');optional.frontend='authenticated-html-read-passed-rendering-unverified';}
 if(optional.predictions==='checked'){const result=await get('/api/chat/predictions');optional.predictionSource=result.focusa?.status??'unknown';}if(optional.network==='checked'){const result=await get('/api/chat/technical/network');optional.networkCollection=result.collection??'unknown';}
 return {status:'loopback-core-read-checks-passed',installationId:health.installationId,bootId:health.bootId,checks:{identity:true,settings:true,board:true,manifest:true,sources:true},optional,sourceConnected:sources.available,settingsRevision:settings.revision,boardRevision:board.revision,writeAcceptance:'not-attempted',businessAcceptance:'not-tested',productionDeployment:false};
}
export async function coreCommand(argv,environment=process.env){
 const [command,...args]=argv;if(!['serve','doctor','stop'].includes(command))fail('supported_core_commands_serve_doctor_stop');const keys=['--bundle','--state-root','--origin','--port',...(command==='serve'?[]:['--actor'])],allowed=command==='serve'?[...keys,'--frontend','--frontend-sha256']:keys,flags={};
 for(let i=0;i<args.length;i+=2){if(!allowed.includes(args[i])||Object.hasOwn(flags,args[i])||!args[i+1]||args[i+1].startsWith('--'))fail('invalid_core_arguments');flags[args[i]]=args[i+1];}if(keys.some(k=>!Object.hasOwn(flags,k))||!/^\d{1,5}$/.test(flags['--port']))fail('required_core_arguments_missing');
 const options={bundleDirectory:flags['--bundle'],stateRoot:flags['--state-root'],origin:flags['--origin'],port:Number(flags['--port']),bridgeSecret:environment.PORTAL_CORE_BRIDGE_SECRET,actor:flags['--actor'],frontendDirectory:flags['--frontend']??null,frontendManifestSha256:flags['--frontend-sha256']??null};return command==='serve'?startCoreService(options):probeCore({...options,stop:command==='stop'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const result=await coreCommand(process.argv.slice(2));if(typeof result.close==='function'){const {close,...receipt}=result;console.log(JSON.stringify({status:'core-listening',...receipt,productionDeployment:false}));let stopping=false;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(stopping)return;stopping=true;await close();console.log(JSON.stringify({status:'core-stopped',installationId:result.installationId,bootId:result.bootId}));});}else console.log(JSON.stringify(result));}catch(error){console.error(JSON.stringify({ok:false,code:error.code??'local_core_operation_failed',productionDeployment:false}));process.exitCode=2;}
}
