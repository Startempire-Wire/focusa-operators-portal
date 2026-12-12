/** Optional existing-watch registration. No filesystem/provider/scheduler defaults. */
import {createHash} from 'node:crypto';
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9._:@+]{1,120}$/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const scopeKeys=['installationId','functionId','sourceId','optionId','assignedActor','requestId'];

/** Metadata only: event titles, bodies, links, account identities and errors never return. */
export function calendarCacheStatus(cache,{installationId,sourceId,expectedCacheBinding,expectedSelectionHash=null,expectedSelectedCount=null,now=Date.now()}={}){
 if(!token(installationId)||!token(sourceId)||!/^[a-f0-9]{64}$/.test(expectedCacheBinding)||!Number.isFinite(now))throw Error('Explicit calendar cache scope required');
 if(cache===null||cache===undefined)return{state:'never-checked',sourceCheckedAt:null,retryAt:null};
 const invalid=()=>({state:'binding-invalid',sourceCheckedAt:null,retryAt:null});
 if(!cache||typeof cache!=='object'||cache.binding!==expectedCacheBinding||cache.failure!==undefined&&cache.failure!==true)return invalid();
 const s=cache.snapshot;
 if(expectedSelectionHash!==null){if(!/^[a-f0-9]{64}$/.test(expectedSelectionHash)||!Number.isInteger(expectedSelectedCount)||expectedSelectedCount<0||expectedSelectedCount>6)return invalid();if(s&&typeof s.selectionHash!=='string')return invalid();if(s&&s.selectionHash!==expectedSelectionHash)return{state:'selection-not-read',sourceCheckedAt:null,retryAt:null};}else if(s?.selectionHash!==undefined)return invalid();
 if(s?.configurationState==='not-selected'){if(s.schema!=='portal-calendar-cache.v1'||s.installationId!==installationId||s.sourceId!==sourceId||s.checkedAt!==null||expectedSelectedCount!==0||!Array.isArray(s.events)||s.events.length||cache.failure===true)return invalid();return{state:'intentionally-not-selected',sourceCheckedAt:null,retryAt:null};}
 const initialAggregateFailure=expectedSelectionHash!==null&&expectedSelectedCount>0&&cache.failure===true&&s?.checkedAt===null&&['connected','selection-unverified'].includes(s.configurationState)&&Array.isArray(s.events)&&s.events.length===0;
 if(s!==null&&s!==undefined&&(s.schema!=='portal-calendar-cache.v1'||s.installationId!==installationId||s.sourceId!==sourceId||!date(s.checkedAt)&&!initialAggregateFailure||s.checkedAt!==null&&Date.parse(s.checkedAt)>now+60000||!date(s.windowStart)||!date(s.windowEnd)||Date.parse(s.windowEnd)<=Date.parse(s.windowStart)||typeof s.hasMore!=='boolean'||!Array.isArray(s.events)||s.events.length>100))return invalid();
 if(cache.failure===true){
  if(!date(cache.retryAt))return invalid();
  return{state:Date.parse(cache.retryAt)>now?'failure-waiting':'failure-due',sourceCheckedAt:s?.checkedAt??null,retryAt:Date.parse(cache.retryAt)>now?cache.retryAt:null};
 }
 return{state:s?'last-known-readable':'never-checked',sourceCheckedAt:s?.checkedAt??null,retryAt:null};
}

/** Host injects its protected-cache reader and optionally its existing canonical read.
 * The ordinary recovery registry owns incidents, deadlines, retained-agent routing
 * and due admission. A retry never bypasses the canonical reader's actor/backoff.
 */
export function createCalendarRecoveryFunction({installationId,sourceId,optionId,assignedActor,expectedCacheBinding,readCache,retryCanonicalRead=null,selectionProof=null,now=Date.now,waitingMs=60000}={}){
 if(![installationId,sourceId,optionId,assignedActor].every(token)||!/^[a-f0-9]{64}$/.test(expectedCacheBinding)||typeof readCache!=='function'||retryCanonicalRead!==null&&typeof retryCanonicalRead!=='function'||typeof now!=='function'||!Number.isInteger(waitingMs)||waitingMs<30000||waitingMs>300000)throw Error('Explicit assigned calendar recovery binding required');
 if(selectionProof!==null&&(!/^[a-f0-9]{64}$/.test(selectionProof.hash)||!Number.isInteger(selectionProof.count)||selectionProof.count<0||selectionProof.count>6))throw Error('Independent current selection proof required');
 const functionId='calendar-source-status',binding={installationId,functionId,sourceId,optionId,assignedActor};
 async function check(input){
  if(!input||Object.entries(binding).some(([key,value])=>input[key]!==value)||!token(input.requestId))throw Error('Calendar recovery scope mismatch');
  const scope=Object.fromEntries(scopeKeys.map(key=>[key,input[key]]));
  let status;
  try{
   status=calendarCacheStatus(await readCache(),{installationId,sourceId,expectedCacheBinding,expectedSelectionHash:selectionProof?.hash??null,expectedSelectedCount:selectionProof?.count??null,now:now()});
   if(status.state==='failure-due'&&retryCanonicalRead){
    // Only an actual persisted due failure permits this existing canonical read.
    // Its return value is not proof: independently re-read the protected cache.
    try{await retryCanonicalRead({...scope,deadlineAtMs:input.deadlineAtMs});}catch{}
    status=calendarCacheStatus(await readCache(),{installationId,sourceId,expectedCacheBinding,expectedSelectionHash:selectionProof?.hash??null,expectedSelectedCount:selectionProof?.count??null,now:now()});
   }
  }catch{status={state:'cache-read-unconfirmed',sourceCheckedAt:null,retryAt:null};}
  const at=now(),state=status.state,result=['last-known-readable','intentionally-not-selected'].includes(state)?'pass':['never-checked','selection-not-read','failure-waiting'].includes(state)?'waiting':state==='cache-read-unconfirmed'?'unknown':'fail';
  const retryAt=status.retryAt??(['never-checked','selection-not-read'].includes(state)?new Date(at+waitingMs).toISOString():null);
  return{...scope,status:result,checkedAt:new Date(at).toISOString(),proofId:'calendar-'+digest({scope,status,checkedAt:at}).slice(0,48),reasonCode:'calendar-'+state,...retryAt?{retryAt}:{},observation:{sourceCheckedAt:status.sourceCheckedAt,providerFreshness:'not-checked-by-probe',scope:'saved-read-path-status'}};
 }
 return{id:functionId,sourceId,optionId,assignedActor,label:'Calendar saved source status',partnerLabel:'Office operating partner',capabilityVersion:selectionProof?'calendar-cache-status-v2-selection':'calendar-cache-status-v1',maxAgeMs:300000,check};
}
