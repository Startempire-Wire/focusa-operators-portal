import { createPortalCalendarConfiguration } from '../portal/server/portal-calendar-configuration.mjs';
import { createPortalNotificationService } from '../portal/server/portal-notification-service.mjs';
import { PortalApplication } from '../portal/server/portal-application.mjs';
import { calendarReader } from './calendar.mjs';
import { financeOptions } from './finance.mjs';
import { createAdminNetworkCollector } from '../portal/server/admin-network-collector.mjs';
import { activityReader } from './activity.mjs';
import { join } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import { existsSync,lstatSync,readFileSync,renameSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function recover(dir,manifest) {
 const root=join(dir,'runtime'),lock=join(root,'core.lock.private.json');
 if(!existsSync(lock))return;
 if(!lstatSync(root).isDirectory()||!lstatSync(lock).isFile())throw Error('Unexpected runtime path');
 const rec=JSON.parse(readFileSync(lock,'utf8'));
 if(rec.installationId!==manifest.installationId||!Number.isInteger(rec.pid)||rec.pid<=1)throw Error('Unknown lock');
 try{process.kill(rec.pid,0);throw Error('A core is already active');}catch(e){if(e.code!=='ESRCH')throw e;}
 for(const name of ['board.sqlite','cms.sqlite']){
  const file=join(root,name);
  if(!lstatSync(file).isFile())throw Error('Invalid state');
  const db=new DatabaseSync(file,{readOnly:true});
  try{if(db.prepare('pragma quick_check').get().quick_check!=='ok')throw Error('State review required');}finally{db.close();}
 }
 renameSync(lock,join(dir,'retired-lock-'+Date.now()+'.json'));
}
// Read only the same redacted owner projection used by Bots. A shared
// board must never turn a private activity feed into a viewer's catalog.
export function workflowOptions(manifest,readActivity) {
 const {installationId,access:{ownerActors,viewerActors}}=manifest;
 if(ownerActors.length!==1||viewerActors.length!==0)return {};
 const actor=ownerActors[0],sourceId='enabled-workflows',optionId='primary';
 const saveScope=createHash('sha256').update(JSON.stringify({actor,installationId})).digest('hex');
 return {
  coreOptions:{
   routineCatalog:{sourceId,optionId,fromAssignedActivity:true},
   connections:{
    approvedSources:[{id:sourceId,label:'Scheduled workflows',cardTypes:['routines'],options:[{id:optionId,label:'Enabled workflows'}]}],
    defaults:[{typeId:'routines',sourceId,optionId,enabled:true,refreshSeconds:60}]
   }
  },
  routineJobsReader:async request=>{
   if(request.installationId!==installationId)throw Error('Workflow scope mismatch');
   const v=await readActivity({installationId,actor,saveScope});
   if(v.installationId!==installationId||v.saveScope!==saveScope||v.state!=='current')return null;
   const rows=v.workers.filter(w=>w.kind==='automation-worker');
   const jobs=rows.map(({id,status,observedAt})=>({id,enabled:true,
    ...(['completed','failed'].includes(status)?{lastRunStatus:status,lastRunAt:observedAt}:{})}));
   return {installationId,complete:true,total:jobs.length,observedAt:v.checkedAt,jobs,
    definitions:rows.map(({id,name})=>({id,label:name,jobIds:[id],enabledWhen:'all'}))};
  }
 };
}
// The private installation declares scope. A Tailscale sighting never grants
// access, creates a machine assignment or exposes an unassigned computer.
export function networkOptions(manifest,binding,readStatus) {
 if(binding===undefined)return {};
 const {installationId,access:{ownerActors}}=manifest;
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:@+-]{0,127}$/.test(id);
 const invalid=()=>{throw Error('Invalid private computer assignments');};
 if(!binding||binding.provider!=='tailscale'||binding.installationId!==installationId||
    !ownerActors.includes(binding.actor)||!Array.isArray(binding.devices)||!binding.devices.length||
    binding.devices.length>100||!validId(binding.localDeviceId))invalid();
 const deviceAssignments=binding.devices.map(row=>{
  if(!validId(row?.deviceId)||!['cloud','windows','linux','mac','other'].includes(row.kind)||
     typeof row.label!=='string'||!row.label.trim()||row.label.length>100||/[<>\x00-\x1f]/.test(row.label))invalid();
  return {deviceId:row.deviceId,label:row.label.trim(),kind:row.kind};
 });
 const allowedDeviceIds=deviceAssignments.map(row=>row.deviceId);
 if(!allowedDeviceIds.includes(binding.localDeviceId)||new Set(allowedDeviceIds).size!==allowedDeviceIds.length)invalid();
 const network={adminActors:[binding.actor],allowedDeviceIds,deviceAssignments};
 const networkSnapshotReader=createAdminNetworkCollector({installationId,
  cloudDeviceId:binding.localDeviceId,assignedDeviceIds:allowedDeviceIds,
  ...(readStatus?{execute:async()=>({stdout:JSON.stringify(await readStatus())})}:{})});
 return {network,networkSnapshotReader};
}
export async function start(dir,config,frontendDirectory,frontendManifestSha256,{readStatus}={}) {
 const {manifest:m}=config,origin='https://'+m.hostname,key=randomBytes(48).toString('hex');
 const readActivity=activityReader(join(dir,'feed'),m);
 const {coreOptions,...workflow}=config.observer?workflowOptions(m,readActivity):{};
 const {network,networkSnapshotReader}=networkOptions(m,config.network,readStatus);
 const {connections,financeFactory}=financeOptions(dir,m,config.finance,coreOptions?.connections);
 const app=new PortalApplication({mode:'core',bundleDirectory:join(dir,'bundle'),stateRoot:join(dir,'runtime'),
  bridgeSecret:key,origin,port:0,frontendDirectory,frontendManifestSha256,assistantLink:config.assistantLink??null,
  // Use only dedicated, operator-provisioned bindings. The core validates
  // the installation, account, read actors and root marker before reading.
  ...(config.recordSource?{sourceOptions:{binding:config.recordSource}}:{}),
  ...(config.reportSource?{reportOptions:{binding:config.reportSource}}:{}),
  calendarConfigurationFactory:config.calendar?({db,installationId})=>{
   const reader=calendarReader(config), bound=config.calendar.actor;
   const selection={calendarIds:['owner-calendar'],meetingBindingId:null};
   const configuration=createPortalCalendarConfiguration({db,installationId,readActors:[bound],
    editActors:[],shareActors:[],initialSelection:selection,catalogMaxAgeMs:240000,
    catalogReader:async()=>{
     const {source}=await reader.read(bound);
     if(!['current','partial'].includes(source.state))throw Error('Calendar refresh pending');
     return {installationId,state:'current',checkedAt:source.checkedAt,hasMore:false,meetingBindings:[],
      calendars:[{id:'owner-calendar',label:'Primary calendar',primary:true,timeZone:source.timeZone,
       provider:source.provider,readAuthorized:true}]};
    }});
   return {configuration,reader};
  }:null,
  notificationFactory:({db,installationId,owners})=>createPortalNotificationService({
   db,installationId,canRead:actor=>owners.includes(actor),canPublish:()=>false,canReadTechnical:()=>false
  }),
  workforceDispatch:async req=>{
   if(req.operation==='list'&&req.installationId===m.installationId&&m.access.ownerActors.includes(req.actor))return [];
   throw Object.assign(Error('This installation is observing runs only.'),{status:403});
  },
  workforceReadinessReader:async()=>({readyTemplateIds:[],route:'unknown',checkedAt:new Date().toISOString(),reason:'Tracking only. Starting new assignments requires an enrolled execution provider.'}),
  ...workflow,...(network?{networkSnapshotReader}:{}),
  financeFactory,
  ...(coreOptions||network||connections?{coreOptions:{...coreOptions,...(connections?{connections}:{}),...(network?{network}:{})}}:{}),
  workforceSupplementalActivityReader:readActivity
 });
 await app.start();
 const port=app.address.port;
 async function read(path,actor=m.access.ownerActors[0]){
  const res=await fetch('http://127.0.0.1:'+port+path,{redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'x-portal-bridge-secret':key,'x-portal-actor':actor}});
  if(!res.ok)throw Error('Core '+res.status+' on '+path.split('?')[0]);
  return res.headers.get('content-type')?.includes('json')?res.json():res.text();
 }
 return {port,key,read,close:()=>app.close()};
}
