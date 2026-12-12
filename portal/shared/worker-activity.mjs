import {assertWorkTargets,assertWorkDescription} from './work-targets.mjs';
/** Authenticated execution activity only; never business membership or completion. */
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_.:@/]{1,180}$/.test(v)&&!v.includes('..');
const text=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\x00-\x1f<>]/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const fail=()=>{throw Object.assign(Error('The connected worker activity could not be verified for this office.'),{code:'invalid_control_response',status:502});};
export function unavailableWorkerActivity(installationId,saveScope){return{schema:'portal-worker-activity.v1',installationId,saveScope,state:'unavailable',checkedAt:null,workers:[],sourceLabel:'Assigned worker activity',coverage:'No approved execution source is connected.'};}
export function assertWorkerActivity(v,installationId,saveScope){
 if(!v||Object.keys(v).some(k=>!['schema','installationId','saveScope','state','checkedAt','workers','sourceLabel','coverage'].includes(k))||v.schema!=='portal-worker-activity.v1'||v.installationId!==installationId||v.saveScope!==saveScope||!['current','partial','stale','unavailable'].includes(v.state)||v.checkedAt!==null&&!date(v.checkedAt)||v.state!=='unavailable'&&!date(v.checkedAt)||!Array.isArray(v.workers)||v.workers.length>100||!text(v.sourceLabel,180)||!text(v.coverage,600))fail();
 const ids=new Set();for(const w of v.workers){if(!w||!token(w.id)||ids.has(w.id)||!text(w.name,120)||!['agent','sub-agent','automation-worker'].includes(w.kind)||w.parentId!==null&&!token(w.parentId)||!['running','idle','completed','failed','blocked','unknown','queued','cancelled','timed-out'].includes(w.status)||!text(w.task,600)||!text(w.sourceLabel,180)||!date(w.observedAt)||w.businessLabel!==undefined&&!text(w.businessLabel,120)||Object.keys(w).some(k=>!['id','name','kind','parentId','status','task','businessLabel','observedAt','sourceLabel','targets','workDescription'].includes(k)))fail();if(w.targets!==undefined)assertWorkTargets(w.targets);if(w.workDescription!==undefined)assertWorkDescription(w.workDescription);ids.add(w.id);}
 for(const w of v.workers)if(w.parentId&&!ids.has(w.parentId))fail();
 if(v.state==='unavailable'&&v.workers.length)fail();return v;
}
