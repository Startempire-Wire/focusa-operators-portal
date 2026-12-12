/** Server-only, read-only adapter for an explicitly bound saved watch receipt.
 * No provider, installation discovery, file writes, or per-card polling.
 */
import {constants,openSync,closeSync,fstatSync,readSync,realpathSync,lstatSync} from 'node:fs';
import {isAbsolute,resolve} from 'node:path';
import {validateBusinessSourceBinding} from './business-source-bindings.mjs';
import {verifyBusinessSourceRoot} from './portable-business-sources.mjs';
import {widgetDefinition} from '../shared/business-widgets.mjs';

export const CACHED_WIDGET_SOURCES=Object.freeze({
 reports:Object.freeze({
  checkId:'owner-report-library',
  capability:'read-sent-reports',kind:'sent-report-archive',meaning:'verified-published-reports',
  qualification:'Healthy current index read of the validated sent-report archive; original index observation required.',
 }),
 routines:Object.freeze({
  checkId:'routine-freshness',
  capability:'read-routine-receipts',kind:'routine-receipts',meaning:'verified-routines-needing-action',
  qualification:'Enabled routine sources needing refresh or a recorded failed attempt; never completed business work.',
 }),
});
export const ROUTINE_STATUS_WIDGET_SOURCE=Object.freeze({
 capability:'read-routine-receipts',kind:'routine-receipts',meaning:'verified-routines-needing-action',
 schema:'simplylucy.business.routine-status.v1',
 qualification:'Current dated routine source-readiness status; never evidence of completed business work.',
});
const MAX_RECEIPT_BYTES=524288;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const count=v=>Number.isSafeInteger(v)&&v>=0;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};

function validateCache(value,routineStatus=false){
 if(!object(value)||Object.keys(value).sort().join(',')!=='allowedTypes,format,path,scope'||
    !(routineStatus?['routine-status-v1']:['operations-watch-latest-v1','operations-watch-deep-v1']).includes(value.format)||
    value.scope!=='protected-root-marker'||typeof value.path!=='string'||!value.path||
    isAbsolute(value.path)||value.path.includes('\\')||value.path.split('/').some(p=>!p||p==='.'||p==='..')||
    !Array.isArray(value.allowedTypes)||!value.allowedTypes.length||value.allowedTypes.length>2||
    new Set(value.allowedTypes).size!==value.allowedTypes.length||value.allowedTypes.some(id=>!Object.hasOwn(CACHED_WIDGET_SOURCES,id))||
    value.format==='operations-watch-deep-v1'&&value.allowedTypes.includes('routines')||
    routineStatus&&(value.allowedTypes.length!==1||value.allowedTypes[0]!=='routines'))fail('invalid_widget_cache_binding');
 return Object.freeze({...value,allowedTypes:Object.freeze([...value.allowedTypes])});
}

/** One bounded regular-file read; every path component must remain inside the
 * admitted root and may not be redirected through a symlink. */
function readBoundReceipt(binding,path){
 if(realpathSync(binding.root)!==binding.root||lstatSync(binding.root).isSymbolicLink()||realpathSync(path)!==path)throw Error('widget_cache_location_changed');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>MAX_RECEIPT_BYTES)throw Error('widget_cache_bound_exceeded');
  const bytes=Buffer.alloc(MAX_RECEIPT_BYTES+1);let length=0;
  while(length<bytes.length){const n=readSync(fd,bytes,length,bytes.length-length,null);if(!n)break;length+=n;}
  if(length>MAX_RECEIPT_BYTES)throw Error('widget_cache_bound_exceeded');
  return JSON.parse(bytes.subarray(0,length).toString('utf8'));
 }finally{closeSync(fd);}
}

const isoSeconds=value=>typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=8640000000000?new Date(value*1000).toISOString():null;
function checkTime(value,now){const at=isoSeconds(value);return at&&Date.parse(at)<=now+60000?at:null;}
function rawSource(typeId,value,observedAt,verifiedAt,sourceDate,now){
 const d=CACHED_WIDGET_SOURCES[typeId],maxAge=widgetDefinition(typeId).sourceRequirement.maxAgeMs;
 return {state:now-Date.parse(observedAt)>maxAge||now-Date.parse(verifiedAt)>maxAge?'stale':'current',
  capability:d.capability,meaning:d.meaning,value,observedAt,verifiedAt,...sourceDate?{sourceDate}:{},
  evidence:[{kind:d.kind,label:typeId==='reports'?'Saved reports with verified sending records':'Routine sources needing refresh or a failed attempt; not completed business work',reference:'saved-watch:'+d.checkId}]};
}
function reportSource(check,now){
 const e=check?.evidence;
 const observedAt=checkTime(check?.observedAtSeconds??e?.observedAtSeconds,now);
 if(check?.status!=='healthy'||!object(e)||e.currentIndexRead!==true||!count(e.reports)||!observedAt||
    e.omitted!==undefined&&e.omitted!==0)return {state:'unknown'};
 // Re-reading a receipt does not re-verify its source. Never use adapter time,
 // wrapper time, file modification time, or previous browser-check time here.
 return rawSource('reports',e.reports,observedAt,observedAt,null,now);
}
function routineSource(check,receipt,now){
 const e=check?.evidence,verifiedAt=checkTime(receipt.checkedAt,now);
 if(check?.status!=='healthy'||!object(e)||!verifiedAt||
    typeof e.ageSeconds!=='number'||!Number.isFinite(e.ageSeconds)||e.ageSeconds<0||e.ageSeconds>86400||
    !Array.isArray(e.programs)||!e.programs.length||e.programs.length>100)return {state:'unknown'};
 const observedAt=checkTime(receipt.checkedAt-e.ageSeconds,now);
 if(!observedAt)return {state:'unknown'};
 const ids=new Set(),dates=[];let attention=0,enabled=0;
 for(const p of e.programs){
  if(!object(p)||typeof p.program_id!=='string'||!p.program_id||ids.has(p.program_id)||typeof p.enabled!=='boolean')return {state:'unknown'};
  ids.add(p.program_id);if(!p.enabled)continue;enabled++;
  if(!['prepared','failed','error','blocked','update_failed'].includes(p.state)||
     !['prepared','failed','error','blocked'].includes(p.last_attempt_status)||
     !['fresh','stale_or_unavailable','stale','unavailable'].includes(p.source_state)||
     typeof p.last_result_reusable_as_current!=='boolean')return {state:'unknown'};
  if(typeof p.last_prepared_at==='string'&&Number.isFinite(Date.parse(p.last_prepared_at))&&Date.parse(p.last_prepared_at)<=Date.parse(observedAt)+60000)dates.push(p.last_prepared_at);
  else if(p.state==='prepared')return {state:'unknown'};
  if(p.source_state!=='fresh'||!p.last_result_reusable_as_current||['failed','error','blocked','update_failed'].includes(p.state)||['failed','error','blocked'].includes(p.last_attempt_status))attention++;
 }
 if(!enabled)return {state:'unknown'};
 dates.sort((a,b)=>Date.parse(a)-Date.parse(b));
 return rawSource('routines',attention,observedAt,verifiedAt,dates[0]??null,now);
}

/** Protected server composition only. The board authorizes owners/agents before
 * calling this adapter; a browser must never supply binding/cache/read helpers.
 * A null configuration performs zero marker, file, or provider reads.
 */
function createSource({binding=null,cache=null,now=Date.now,admitRoot=verifyBusinessSourceRoot,readReceipt=readBoundReceipt}={},routineStatus=false){
 const scope=binding===null?null:validateBusinessSourceBinding(binding);
 const configured=cache===null?null:validateCache(cache,routineStatus);
 if((scope===null)!==(configured===null))fail('widget_cache_and_source_binding_required');
 return async function readSnapshot(request){
  if(!scope)return {installationId:null,sources:{}};
  if(!object(request)||request.installationId!==scope.installationId)fail('This business connection belongs to a different office.',403);
  if(!Array.isArray(request.typeIds)||request.typeIds.length>24||request.typeIds.some(id=>!widgetDefinition(id)))fail('invalid_widget_source_request');
  const types=[...new Set(request.typeIds)].filter(id=>configured.allowedTypes.includes(id));
  const result={installationId:scope.installationId,sources:{}};
  if(!types.length)return result;
  const unavailable=state=>({...result,sources:Object.fromEntries(types.map(id=>[id,{state}]))});
  try{
   if(await admitRoot(scope)!==true)return unavailable('unknown');
   const receipt=await readReceipt(scope,resolve(scope.root,configured.path),MAX_RECEIPT_BYTES);
   if(!object(receipt))return unavailable('unknown');
   // Legacy saved watch receipts are explicitly root-bound. If a producer adds
   // identity metadata, any mismatch fails closed instead of being ignored.
   for(const key of ['installationId','account','requestActor'])if(receipt[key]!==undefined&&receipt[key]!==scope[key])return unavailable('unknown');
   if(routineStatus){
    if(receipt.schema!==ROUTINE_STATUS_WIDGET_SOURCE.schema||receipt.business_completion_verified!==false||
       !Array.isArray(receipt.programs)||receipt.programs.some(p=>p?.business_completion_verified!==false)||
       typeof receipt.checked_at!=='string'||!Number.isFinite(Date.parse(receipt.checked_at)))return unavailable('unknown');
    const checkedAt=Date.parse(receipt.checked_at)/1000;
    const raw=routineSource({status:'healthy',evidence:{ageSeconds:0,programs:receipt.programs}},{checkedAt},now());
    if(raw.evidence)raw.evidence=[{kind:'routine-receipts',label:'Routine source checks needing refresh; not completed business work',reference:'saved-routine-status:source-readiness'}];
    result.sources.routines=raw;return result;
   }
   let checks;
   if(configured.format==='operations-watch-latest-v1'){
    if(!Array.isArray(receipt.results)||receipt.results.length>300)return unavailable('unknown');
    const ids=new Set();checks=new Map();
    for(const check of receipt.results){if(!object(check)||typeof check.id!=='string'||ids.has(check.id))return unavailable('unknown');ids.add(check.id);checks.set(check.id,check);}
   }else{
    if(!object(receipt.checks)||Object.keys(receipt.checks).length>300)return unavailable('unknown');
    checks=new Map(Object.entries(receipt.checks));
   }
   const time=now();
   for(const type of types){const check=checks.get(CACHED_WIDGET_SOURCES[type].checkId);result.sources[type]=type==='reports'?reportSource(check,time):routineSource(check,receipt,time);}
   return result;
  }catch{return unavailable('error');}
 };
}

export function createCachedBusinessWidgetSource(options={}){return createSource(options,false);}
/** Separately and explicitly bound to the current routine status root. Never
 * falls back to a watch receipt or crosses to another installation/root. */
export function createRoutineStatusWidgetSource(options={}){return createSource(options,true);}
