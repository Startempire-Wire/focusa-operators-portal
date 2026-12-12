import {notificationPreferences,assertNotificationPreferences,NOTIFICATION_SCHEMA} from '../../../../shared/portal-notifications.mjs';
import {createBrowserPortalControls} from '../../../../shared/portal-agent-controls.mjs';
export type NotificationPreferences=ReturnType<typeof notificationPreferences>;
export type NotificationEvent={schema:string;id:string;sequence:number;kind:string;category:string;audience:string;title:string;summary:string;severity:string;href:string;observedAt:string;recordedAt:string;verified:true;acknowledgedAt:string|null};
export const NOTIFICATION_DISPLAY='portal:notification-display:v1';
export function createNotificationDisplay(){
 let preferences=$state<NotificationPreferences>(notificationPreferences()),events=$state<NotificationEvent[]>([]),ready=$state(false),busy=$state(false),message=$state(''),scope=$state<string|null>(null),technicalAuthorized=$state(false),revision=$state(0),preview=$state(0),generation=$state(0),pending=$state<string|null>(null);
 let installationId:string|null=null,reading=false,stopped=false,cursor=0,epoch=0;
 const clear=()=>{epoch++;generation++;ready=false;scope=null;installationId=null;events=[];preferences=notificationPreferences();technicalAuthorized=false;cursor=0;revision=0;};
 const client=()=>createBrowserPortalControls({origin:location.origin,installationId,actorScope:scope,technicalScope:technicalAuthorized,storage:sessionStorage});
 const verified=(v:any)=>{if(v?.schema!==NOTIFICATION_SCHEMA||typeof v.installationId!=='string'||!(/^[a-f0-9]{64}$/.test(v.saveScope??''))||scope&&v.saveScope!==scope||installationId&&v.installationId!==installationId)throw Error('Notification identity changed');return v;};
 async function refresh(){
  if(reading||stopped||document.hidden)return;reading=true;const current=epoch;
  try{
   const pref=verified((await client().execute('notifications.preferences.read',{})).result),all:NotificationEvent[]=[];let next=cursor,more=true,pages=0;
   while(more&&pages++<5){const value=verified((await client().execute('notifications.read',{afterSequence:next,limit:100})).result);if(value.saveScope!==pref.saveScope||!Array.isArray(value.events)||!Number.isSafeInteger(value.nextSequence))throw Error('Notification coverage unverified');all.push(...value.events);next=value.nextSequence;more=value.hasMore===true;}
   if(more)throw Error('Notification coverage exceeded bound');if(stopped||current!==epoch)return;
   scope=pref.saveScope;installationId=pref.installationId;technicalAuthorized=pref.technicalAuthorized===true;preferences=assertNotificationPreferences(pref.preferences);revision=pref.revision;events=[...events,...all].slice(-500);cursor=next;ready=true;
   if(!pending)message='';
  }catch{if(!stopped&&current===epoch){clear();message='Business updates could not be checked. Your work records are unchanged.';}}
  finally{reading=false;}
 }
 async function reconcile(){
  if(!pending||busy||!ready)return;busy=true;const current=epoch;
  try{const response=await client().execute('notifications.request.read',{requestId:pending});if(stopped||current!==epoch)return;const value=response.receipt as any;
   if(value?.schema===NOTIFICATION_SCHEMA&&value?.saveScope===scope&&value?.kind==='preferences'&&value.requestReceipt?.requestId===pending&&value.requestReceipt?.kind==='preferences-save'){pending=null;await refresh();message='Notification settings saved.';}else message='The original settings change is not confirmed yet. It has not been sent again.';
  }catch{if(current===epoch)message='The original settings change still needs checking. It has not been sent again.';}finally{if(current===epoch)busy=false;}
 }
 async function change(value:NotificationPreferences){
  if(!ready||busy||pending)return;let selected:NotificationPreferences;try{selected=assertNotificationPreferences(value);}catch{return;}
  busy=true;const current=epoch,requestId=crypto.randomUUID();pending=requestId;
  try{const result=await client().execute('notifications.preferences.save',{requestId,expectedRevision:revision,preferences:selected});if(stopped||current!==epoch)return;
   if(['confirmed','saved'].includes(result.state)){pending=null;await refresh();message='Notification settings saved.';}else message='The original settings change needs checking. It has not been sent again.';
  }catch{if(current===epoch)message='The original settings change needs checking. It has not been sent again.';}finally{if(current===epoch)busy=false;}
 }
 return{get preferences(){return preferences},get events(){return events},get ready(){return ready},get busy(){return busy},get message(){return message},get scope(){return scope},get technicalAuthorized(){return technicalAuthorized},get preview(){return preview},get generation(){return generation},get pending(){return pending},change,reconcile,refresh,showPreview(){if(ready)preview++;},start(){stopped=false;void refresh();const pulse=()=>void refresh();window.addEventListener('portal:live-update',pulse);window.addEventListener('portal:agent-tools-ready',pulse);document.addEventListener('visibilitychange',pulse);return()=>{stopped=true;clear();window.removeEventListener('portal:live-update',pulse);window.removeEventListener('portal:agent-tools-ready',pulse);document.removeEventListener('visibilitychange',pulse);};}};
}
export type NotificationDisplay=ReturnType<typeof createNotificationDisplay>;
