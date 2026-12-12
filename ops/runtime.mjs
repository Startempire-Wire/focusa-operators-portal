import { createPortalCalendarConfiguration } from '../portal/server/portal-calendar-configuration.mjs';
import { createPortalNotificationService } from '../portal/server/portal-notification-service.mjs';
import { PortalApplication } from '../portal/server/portal-application.mjs';
import { calendarReader } from './calendar.mjs';
import { activityReader } from './activity.mjs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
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
export async function start(dir,config,frontendDirectory,frontendManifestSha256) {
 const {manifest:m}=config,origin='https://'+m.hostname,key=randomBytes(48).toString('hex');
 const app=new PortalApplication({mode:'core',bundleDirectory:join(dir,'bundle'),stateRoot:join(dir,'runtime'),
  bridgeSecret:key,origin,port:0,frontendDirectory,frontendManifestSha256,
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
  workforceSupplementalActivityReader:activityReader(join(dir,'feed'),m)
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
