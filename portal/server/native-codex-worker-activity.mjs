/** Read-only projection of parent-qualified native metadata; never a worker registry. */
import{assertWorkTargets}from'../shared/work-targets.mjs';
const text=(v,n=180)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[<>\x00-\x1f]/.test(v);
const id=v=>text(v)&&/^[-A-Za-z0-9_.:@/]+$/.test(v)&&!v.includes('..');
const epoch=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const states={inProgress:'running',completed:'completed',failed:'failed',interrupted:'cancelled',cancelled:'cancelled'};
export function projectNativeCodexWorkers(snapshot,{now=Date.now(),freshMs=150000}={}){
 if(!snapshot||snapshot.schema!=='native-codex-worker-metadata.v1'||snapshot.scopeVerified!==true||!id(snapshot.parentThreadId)||!Array.isArray(snapshot.rows)||snapshot.rows.length>51)throw Error('Native worker metadata could not be verified.');
 const ids=new Set(),rows=[];
 for(const row of snapshot.rows){
  if(!row||!id(row.threadId)||ids.has(row.threadId)||row.parentThreadId!==null&&row.parentThreadId!==snapshot.parentThreadId||row.parentThreadId===null&&row.threadId!==snapshot.parentThreadId||!text(row.name,120)||!text(row.task,600)||!epoch(row.observedAtMs)||row.observedAtMs>now+60000||!text(row.nativeTurnStatus,60))throw Error('Native worker metadata could not be verified.');
  ids.add(row.threadId);const stale=now-row.observedAtMs>freshMs;
  const targets=row.targets===undefined?undefined:assertWorkTargets(row.targets);
  const status=states[row.nativeTurnStatus]??'unknown';
  const effective=status==='running'&&stale?'unknown':status;
  rows.push({stale:status==='running'&&stale,worker:{id:'codex:'+row.threadId,name:row.name,kind:row.parentThreadId===null?'agent':'sub-agent',parentId:row.parentThreadId===null?null:'codex:'+row.parentThreadId,status:effective,task:row.task,observedAt:new Date(row.observedAtMs).toISOString(),sourceLabel:'Native Codex turn records',...targets?{targets:structuredClone(targets)}:{},workDescription:effective==='unknown'?'The worker exists, but its current activity needs checking.':effective==='running'?'The native worker reports work in progress. Its exact current phase is not reported.':'The native run ended. Its delivered result still needs outcome verification.'}});
 }
 if(rows.some(r=>r.worker.parentId&&!ids.has(r.worker.parentId.slice(6))))throw Error('Native worker parent could not be verified.');
 return rows;
}
