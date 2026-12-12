/** Trusted logical catalog + one injected native inventory read. No discovery, scheduler or provider. */
import {widgetDefinition} from '../shared/business-widgets.mjs';
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_:]{1,120}$/.test(v),plain=v=>typeof v==='string'&&v.trim()&&v.length<=100&&!/[\x00-\x1f<>]/.test(v),count=v=>Number.isSafeInteger(v)&&v>=0;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export function routineTimestamp(value){if(typeof value==='number'){if(!Number.isFinite(value)||value<=0)return null;value=value<1e12?value*1000:value;}const time=typeof value==='string'?Date.parse(value):value;return Number.isFinite(time)&&time>0&&time<=8640000000000000?new Date(time).toISOString():null;}
const runStatus=value=>['ok','error','skipped','running','success','completed','failed'].includes(value)?value:'not-recorded';
const deliveryStatus=value=>['delivered','not-delivered','not-requested','unknown'].includes(value)?value:'not-recorded';
export function createRoutineCatalogSource({installationId=null,definitions=[],readJobs=null,now=Date.now,cacheMs=60000,timeoutMs=6000}={}){
 if(!Array.isArray(definitions)||definitions.length>100||!Number.isInteger(cacheMs)||cacheMs<1000||cacheMs>300000||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000||typeof now!=='function')fail('Invalid bounded routine catalog setup');
 const configured=definitions.length>0,ids=new Set(),jobs=new Set();
 if(configured&&(!token(installationId)||typeof readJobs!=='function'))fail('Explicit installation and native inventory reader required');
 const catalog=definitions.map(d=>{if(!d||typeof d!=='object'||Object.keys(d).sort().join(',')!=='enabledWhen,id,jobIds,label'||!token(d.id)||ids.has(d.id)||!plain(d.label)||!['any','all'].includes(d.enabledWhen)||!Array.isArray(d.jobIds)||!d.jobIds.length||d.jobIds.length>10)fail('Invalid explicit logical routine definition');ids.add(d.id);for(const job of d.jobIds){if(!token(job)||jobs.has(job)||jobs.size>=200)fail('Each native job must belong to one explicit logical routine');jobs.add(job);}return structuredClone(d);});
 let cached=null,cachedAt=-Infinity,pending=null,lastGoodAt=null;
 function empty(state='unknown'){return {state,capability:'read-enabled-business-routines',meaning:'enabled-logical-business-routines',value:null,observedAt:lastGoodAt,verifiedAt:lastGoodAt,sourceDate:lastGoodAt,evidence:[],routineDetails:null};}
 function project(snapshot){
  const at=routineTimestamp(snapshot?.observedAt),time=now();if(!at||Date.parse(at)>time+60000||!Array.isArray(snapshot?.jobs)||snapshot.jobs.length>10000)return empty();
  const matched=new Map();for(const job of snapshot.jobs){if(!jobs.has(job?.id))continue;if(matched.has(job.id))return {...empty(),observedAt:at,verifiedAt:at,sourceDate:at};matched.set(job.id,job);}
  let enabledJobs=0,disabledJobs=0,missingJobs=0;const routines=catalog.map(d=>{
   const rows=d.jobIds.map((id,index)=>{const j=matched.get(id),enabled=typeof j?.enabled==='boolean'?j.enabled:null;if(enabled===true)enabledJobs++;else if(enabled===false)disabledJobs++;else missingJobs++;return {label:d.jobIds.length===1?d.label:d.label+' — scheduled check '+(index+1),enabled,lastRunAt:routineTimestamp(j?.lastRunAtMs??j?.lastRunAt),lastRunStatus:runStatus(j?.lastRunStatus),lastDeliveryStatus:deliveryStatus(j?.lastDeliveryStatus)};});
   const yes=rows.filter(r=>r.enabled===true).length,no=rows.filter(r=>r.enabled===false).length,missing=rows.length-yes-no,enabled=missing?null:d.enabledWhen==='all'?yes===rows.length:yes>0;
   return {id:d.id,label:d.label,enabled,enabledWhen:d.enabledWhen,jobCount:rows.length,enabledJobCount:yes,disabledJobCount:no,missingJobCount:missing,jobs:rows};
  });
  const complete=snapshot.complete===true&&(!Object.hasOwn(snapshot,'total')||count(snapshot.total)&&snapshot.total===snapshot.jobs.length)&&missingJobs===0;
  const details={schema:'business-routine-catalog.v1',observedAt:at,complete,totalRoutines:routines.length,enabledRoutines:routines.filter(r=>r.enabled===true).length,disabledRoutines:routines.filter(r=>r.enabled===false).length,unknownRoutines:routines.filter(r=>r.enabled===null).length,totalJobs:jobs.size,coveredJobs:enabledJobs+disabledJobs,enabledJobs,disabledJobs,missingJobs,routines};
  const current=complete&&time-Date.parse(at)<=widgetDefinition('routines').sourceRequirement.maxAgeMs,state=current?'current':complete?'stale':'unknown';if(current)lastGoodAt=at;
  return {state,capability:'read-enabled-business-routines',meaning:'enabled-logical-business-routines',value:current?details.enabledRoutines:null,observedAt:at,verifiedAt:at,sourceDate:at,evidence:current?[{kind:'routine-catalog',label:'Complete assigned business routine catalog',reference:'routine-catalog:'+installationId}]:[],routineDetails:details};
 }
 function visible(raw){const value=structuredClone(raw);if(value.state==='current'&&now()-Date.parse(value.observedAt)>widgetDefinition('routines').sourceRequirement.maxAgeMs){value.state='stale';value.value=null;value.evidence=[];}return value;}
 async function snapshot(){
  const time=now();if(cached&&time-cachedAt>=0&&time-cachedAt<cacheMs)return visible(cached);if(pending)return visible(await pending.view);
  const attempt={raw:null,view:null};pending=attempt;let timer;attempt.raw=Promise.resolve().then(()=>readJobs({installationId}));attempt.view=Promise.race([attempt.raw,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Routine catalog read timed out')),timeoutMs);})]).then(project).catch(()=>empty('error')).then(result=>{cached=result;cachedAt=now();return result;}).finally(()=>clearTimeout(timer));void attempt.raw.then(()=>attempt.view,()=>attempt.view).finally(()=>{if(pending===attempt)pending=null;});return visible(await attempt.view);
 }
 return async function readSource(request){
  if(!configured)return {installationId,sources:{}};
  if(request?.installationId!==installationId)fail('Routine catalog is not assigned to this installation',403);
  if(!Array.isArray(request.typeIds)||request.typeIds.length>100||request.typeIds.some(id=>!widgetDefinition(id)))fail('Use approved card types');
  if(!request.typeIds.includes('routines'))return {installationId,sources:{}};
  return {installationId,sources:{routines:await snapshot()}};
 };
}
