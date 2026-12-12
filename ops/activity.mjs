import {realpathSync} from "node:fs";
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertWorkerActivity, unavailableWorkerActivity } from '../portal/shared/worker-activity.mjs';

const invoke=promisify(execFile);
const iso=ts=>new Date(ts).toISOString();
const ref=(scope,key)=>createHash('sha256').update(scope+'\0'+key).digest('hex').slice(0,18);
const finished = {done:'completed',ok:'completed',completed:'completed',failed:'failed',error:'failed',queued:'queued',cancelled:'cancelled',aborted:'cancelled',timeout:'timed-out',idle:'idle',blocked:'blocked'};
const result=k=>Object.hasOwn(finished,k)?finished[k]:'unknown';
const valid=t=>Number.isSafeInteger(t)&&t>0&&t<Date.now()+30000;
const labels=[
 [/chief.of.staff/i,'Chief of Staff review'],[/prospect|acquisition/i,'Prospect development'],
 [/github|pull request/i,'Repository review'],[/inbox|CRM/i,'Inbox and CRM'],[/finance|cash flow/i,'Financial review'],
 [/portfolio|commercial.operations/i,'Portfolio review'],[/weekly|leverage/i,'Weekly review'],
 [/warm.follow/i,'Warm follow-up'],[/backup/i,'Backup check'],[/campaign/i,'Campaign review'],
 [/daily|traction/i,'Daily review'],[/repair|recovery/i,'Service recovery'],[/integrity|heartbeat|guard/i,'Service check']
];
// Do not publish titles, session keys, transcripts, schedules' payloads or error messages.
export class RuntimeObserver {
 constructor({agent,installationId,assistantName,omit=[]}) {
  if(!/^[a-z0-9-]+$/.test(agent)||!installationId||!assistantName)throw Error('Explicit scope required');
  this.agent=agent; this.installationId=installationId; this.name=assistantName; this.omit=omit;
 }
 async query(method,params) {
  const {stdout}=await invoke('openclaw',['gateway','call',method,'--params',JSON.stringify(params),'--json'],
    {timeout:16000,maxBuffer:8*1024*1024});
  return JSON.parse(stdout);
 }
 async observe(){
  const [s,c,n]=await Promise.allSettled([
    this.query('sessions.list',{agentId:this.agent,excludeCron:true,includeLastMessage:false,activeMinutes:1440,limit:200}),
    this.query('cron.list',{agentId:this.agent,includeDeliveryPreviews:false,limit:200}),
    this.query('tools.invoke',{name:'subagents',sessionKey:'agent:'+this.agent+':main',args:{action:'list',recentMinutes:1440}})
  ]);
  return this.project(s.value,c.value,Date.now(),n.value?.output?.details);
 }
 project(s,c,now=Date.now(),native=null){
  const prefix='agent:'+this.agent+':',main=prefix+'main',id=k=>ref(this.installationId,k);
  const excluded=x=>this.omit.some(w=>String(x??'').toLowerCase().includes(w.toLowerCase()));
  const items=[];
  const sessionOK=Array.isArray(s?.sessions), jobsOK=Array.isArray(c?.jobs);
  if(!sessionOK&&!jobsOK)throw Error('No activity sources');
  for(const r of sessionOK?s.sessions:[]){
   if(!r.key?.startsWith(prefix)||r.archived||excluded(r.label)||excluded(r.key))continue;
   if(r.key!==main&&!r.key.startsWith(prefix+'subagent:'))continue;
   if(r.agentId&&r.agentId!==this.agent)continue;
   const isMain=r.key===main;
   const ts=r.snapshotAt??r.updatedAt;
   const running=r.hasActiveRun===true&&r.status==='running'&&valid(ts)&&now-ts<120000&&now>=ts-10000;
   const state=running?'running':r.hasActiveRun||r.status==='running'?'unknown':result(r.status);
   items.push({id:id(r.key),kind:isMain?'agent':'sub-agent',parentId:isMain?null:id(r.parentSessionKey||r.spawnedBy||''),
    name:isMain?this.name:'Sub-agent · '+id(r.key).slice(0,6),status:state,
    task:isMain?'Primary operating session':'Delegated session · task details stay private',
    sourceLabel:'Session record',observedAt:iso(running?now:valid(r.updatedAt)?r.updatedAt:now)});
  }
  const registryOK=native?.requesterSessionKey===main&&Array.isArray(native.active)&&Array.isArray(native.recent);
  if(registryOK)for(const [rows,live] of [[native.active,true],[native.recent,false]]){
   for(const row of rows){
    if(excluded(row.label)||!row.sessionKey?.startsWith(prefix+'subagent:'))continue;
    const key=id(row.sessionKey),prior=items.find(w=>w.id===key);
    const verified=live&&row.status==='running'&&valid(row.startedAt)&&!row.endedAt;
    const last=valid(row.endedAt)?row.endedAt:row.startedAt;
    if(prior){
     if(verified&&prior.status==='unknown'){prior.status='running';prior.observedAt=iso(now);prior.sourceLabel='Active sub-agent registry';}
     continue;
    }
    items.push({id:key,kind:'sub-agent',parentId:id(main),name:'Sub-agent · '+key.slice(0,6),
      task:'Delegated session · task details stay private',status:verified?'running':result(row.status),
      sourceLabel:'Sub-agent registry',observedAt:iso(verified||!valid(last)?now:last)});
   }
  }
  for(const j of jobsOK?c.jobs:[]){
   if(j.agentId!==this.agent||!j.enabled||!j.id||excluded(j.name)||excluded(j.id))continue;
   const x=j.state||{},at=x.runningAtMs,hasRun=valid(x.lastRunAtMs);
   const running=valid(at)&&now-at<Math.min(3600000,(Number(j.payload?.timeoutSeconds)||900)*1000);
   const state=running?'running':at?'unknown':hasRun?result(x.lastRunStatus):'idle';
   const label=labels.find(([pattern])=>pattern.test(j.name))?.[1]??'Scheduled workflow';
   const type=j.payload?.kind==='agentTurn'?'Scheduled AI run':'Scheduled event';
   items.push({id:id(j.id),kind:'automation-worker',parentId:null,name:label+' · '+id(j.id).slice(0,5),status:state,
    task:running?'Scheduler reports an active run.':at?'Run state needs checking.':hasRun?'Last run · '+state:'Enabled · no run recorded',
    sourceLabel:type,observedAt:iso(running?now:hasRun?x.lastRunAtMs:now)});
  }
  const workers=items.sort((a,b)=>Number(b.status==='running')-Number(a.status==='running')||b.observedAt.localeCompare(a.observedAt)).slice(0,100);
  for(const w of workers)if(!workers.some(v=>v.id===w.parentId))w.parentId=null;
  const partial=!registryOK||!sessionOK||!jobsOK||s?.hasMore||c?.hasMore||items.length>100;
  return {installationId:this.installationId,checkedAt:iso(now),workers,state:partial?'partial':'current',
   coverage:(sessionOK?'Main and sub-agent sessions updated in the last day. ':'Session source unavailable. ')+(jobsOK?'Enabled scheduled workflows. ':'Workflow source unavailable. ')+(partial?'Coverage is limited. ':'')+'Run status is not proof of delivery. External processes are not included.'};
 }
}
export function activityReader(directory,manifest){
 return async ({installationId,actor,saveScope})=>{
  if(installationId!==manifest.installationId||!manifest.access.ownerActors.includes(actor))throw Error('Wrong scope');
  const empty=unavailableWorkerActivity(installationId,saveScope);
  try{
   const v=JSON.parse(readFileSync(join(directory,'activity.json'),'utf8'));
   if(v.installationId!==installationId||!Number.isFinite(Date.parse(v.checkedAt)))return empty;
   const age=Date.now()-Date.parse(v.checkedAt);
   if(age>150000||age< -10000)return {...empty,state:'stale',checkedAt:v.checkedAt,coverage:'Feed delayed. Running labels are hidden pending a fresh check.'};
   return assertWorkerActivity({...empty,...v,saveScope,sourceLabel:'Operating activity'},installationId,saveScope);
  }catch{return empty;}
 };
}
if(process.argv[1]&&process.argv[1]!=='-'&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 process.umask(0o077);
 const dir=process.argv[2];
 const {observer,manifest}=JSON.parse(readFileSync(join(dir,'install.json'),'utf8'));
 const report=await new RuntimeObserver({...observer,installationId:manifest.installationId,assistantName:manifest.business.assistantName}).observe();
 const out=join(dir,'feed','activity.json');
 writeFileSync(out+'.'+process.pid,JSON.stringify(report),{flag:'wx',mode:0o600});
 renameSync(out+'.'+process.pid,out);
 console.log('Updated activity:',report.state,report.workers.length);
}
