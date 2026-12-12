import {createHash} from 'node:crypto';

/** Pure presentation of an already authorized business response. Never a source reader or authority grant. */
export const BUSINESS_INSIGHT_POLICY='business-consequence-priority.v1';
const groups=[
 ['decisions','Your decision','Specific decisions that need the owner, not technical setup.'],
 ['follow-through','Being handled','The last established step and who is carrying it forward.'],
 ['agenda','Coming up','Selected dated entries, with their original qualifications.'],
 ['money','Money to review','Individual recorded bills and payment notes, not a cash balance.'],
 ['changes','What changed','Only business outcomes supported by typed source evidence.'],
 ['review','Ready for a closer look','Records that need matching or current-state verification.']
];
const amountSentinels=new Set(['unknown','not stated','not available','not reported','not recorded','unspecified','n/a','na','n.a.','none','null','tbd','pending','-','—','–']);
const amountDisplay=value=>{const original=clean(value,80);return original&&!amountSentinels.has(original.toLowerCase().replace(/\s+/g,' ').trim())&&/\p{N}/u.test(original)?original:null;};
const requestRef=v=>typeof v==='string'&&/^[-A-Za-z0-9_:/]{1,250}$/.test(v)?v:null;
const operatorRequest=r=>r?.kind==='request'&&r.responsibility?.role==='operator'&&r.responsibility?.basis==='server-bound-assistant-request'&&r.audienceReview?.state==='unclassified'&&r.audienceReview?.basis==='request-purpose-not-established';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const tech=/\b(?:OpenClaw|Codex|Beads|MCP|Wrangler|Playwright|OAuth|worktree|gateway|debug|deployment|schema)\b/i;
const clean=(v,max=500)=>typeof v==='string'&&!tech.test(v)?v.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,max):'';
const time=(v,now)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now+60000?v:null;
const anyTime=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(v)&&Number.isFinite(Date.parse(v))?v:null;
const array=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const labels={needs_verification:['needs_verification','Recorded; current result needs checking','neutral'],review_needed:['review_needed','Needs matching or review','attention'],recorded:['recorded','Recorded, not independently confirmed','neutral'],response_ready:['response_ready','Response ready; business result not confirmed','neutral'],failed:['failed','The original request needs another check','attention'],working:['working','Request in progress','neutral']};
const basePriority=(rank,level,reasons,dueAt=null,dueBasis=null)=>({rank,level,reasons,dueAt,dueBasis});
function safeLinks(row,origins){
 const out=[],seen=new Set();
 for(const [label,value] of [['Open source',row.href],['Open record',row.recordHref]]){
  if(typeof value!=='string'||value.length>2048||/[\x00-\x20\\]/.test(value))continue;
  let href=null;
  if(/^\/(?:talk|work|knowledge|briefings|office)(?:[/?#]|$)/.test(value)&&!value.startsWith('//')){const url=new URL(value,'https://portal.invalid');if(url.origin==='https://portal.invalid'&&/^\/(?:talk|work|knowledge|briefings|office)(?:\/|$)/.test(url.pathname))href=value;}
  else {try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password&&origins.has(url.origin))href=url.href;}catch{}}
  if(href&&!seen.has(href)){out.push({label,href});seen.add(href);}
 }
 return out;
}
function sourceFor(row,sources){
 const ids=row.kind==='bill'?['tracker-bill']:row.kind==='payment'?['tracker-payment']:row.kind==='document'?['document-records','mail']:row.kind==='request'?['requests']:row.kind==='client'?['client-service','register-entity','register-tax']:[];
 return sources.find(s=>ids.includes(s?.id))??null;
}
function currentness(row,source,now){
 const checkedAt=time(row.checkedAt,now)??time(source?.checkedAt,now);
 const expiresAt=anyTime(source?.expiresAt);
 const explicitStale=row.sourceCurrent===false||source?.state==='stale'||(expiresAt&&Date.parse(expiresAt)<=now);
 const current=!explicitStale&&checkedAt&&source?.state==='current'&&expiresAt&&Date.parse(expiresAt)>now;
 return {sourceStatus:explicitStale?'stale':current?'current':time(row.observedAt,now)?'recorded':'unknown',checkedAt};
}
function typedEvidence(row,now){
 const e=row.insightEvidence;
 if(e?.schema!=='business-insight-evidence.v1'||!['canonical-record','verified-effect'].includes(e.kind)||!clean(e.sourceRef,200)||!time(e.observedAt,now))return null;
 const validUntil=anyTime(e.validUntil),current=!!validUntil&&Date.parse(validUntil)>now;
 const consequence=['financial','legal','security','service-interruption','direct-client'].includes(e.consequence)?e.consequence:null;
 const deadline=e.deadline?.verified===true&&e.deadline.kind==='stated-due-date'?anyTime(e.deadline.at):null;
 const decision=current&&e.decision?.required===true&&e.nextActorRole==='owner'&&clean(e.decision.authorityRef,200)&&clean(e.decision.prompt)?e.decision:null;
 const outcome=e.kind==='verified-effect'&&e.outcome?.verified===true&&clean(e.outcome.reference,200)&&time(e.outcome.establishedAt,now)&&['completed','reply-sent','recorded'].includes(e.outcome.state)?e.outcome:null;
 return {current,consequence,deadline,decision,outcome,sourceRef:clean(e.sourceRef,200),observedAt:e.observedAt,nextActorRole:e.nextActorRole,nextActor:clean(e.nextActor,100)};
}
function priority(row,e,sourceStatus,now){
 if(e?.decision)return basePriority(0,'decision',['The checked record explicitly requires an owner decision.']);
 if(e?.current&&e.consequence&&e.deadline&&Date.parse(e.deadline)<=now+86400000){return basePriority(1,'time-sensitive',[`A source-confirmed ${e.consequence} matter has a stated date ${Date.parse(e.deadline)<now?'that has passed':'within the next day'}.`,'This identifies a source date, not proof that the obligation remains unmet.'],e.deadline,'verified');}
 if(['review_needed','needs_verification','failed'].includes(row.status)||['bill','payment'].includes(row.kind)||e?.consequence&&!e.outcome){
  const reasons=[row.kind==='bill'||row.kind==='payment'?'A financial record needs source verification before treating it as paid or settled.':row.status==='failed'?'The original saved request did not finish; its effect needs checking before another attempt.':'The saved record explicitly needs matching or current-state verification.'];
  const due=anyTime(row.dueAt);
  if(due)reasons.push(Date.parse(due)<now?'Its recorded date has passed; the current result still needs checking.':'The record includes a stated date; its current meaning still needs checking.');
  if(sourceStatus==='stale')reasons.push('Earlier information is retained; a fresh check is needed.');
  return basePriority(2,'needs-check',reasons,due,due?'recorded':null);
 }
 if(row.status==='working')return basePriority(3,'in-progress',['The original saved request is still in progress; no completed service is claimed.']);
 return basePriority(4,'reference',[sourceStatus==='stale'?'Earlier source information is retained for reference.':'A saved record or preparation is available; this alone does not establish a completed business outcome.']);
}
function compare(a,b){return a.priority.rank-b.priority.rank||(a.priority.dueBasis==='verified'&&b.priority.dueBasis==='verified'?(Date.parse(a.priority.dueAt)||Infinity)-(Date.parse(b.priority.dueAt)||Infinity):0)||(Date.parse(b.sourceDate)||0)-(Date.parse(a.sourceDate)||0)||a.id.localeCompare(b.id);}

/** Caller must supply the installation identity of the authenticated, server-bound source. */
export function buildBusinessInsights({installationId,sourceInstallationId,business,approvedLinkOrigins=[],now=Date.now(),maxRows=120,includeOperatorWork=false}={}){
 if(typeof installationId!=='string'||!/^[-A-Za-z0-9_:]{1,120}$/.test(installationId)||sourceInstallationId!==installationId||business?.installationId&&business.installationId!==installationId)throw Error('business_insight_scope_mismatch');
 if(typeof includeOperatorWork!=='boolean')throw Error('invalid_operator_work_option');
 if(!business||typeof business!=='object'||Array.isArray(business)||!Number.isFinite(now)||!Number.isSafeInteger(maxRows)||maxRows<1||maxRows>240)throw Error('invalid_business_insight_input');
 if(!Array.isArray(approvedLinkOrigins)||approvedLinkOrigins.length>20)throw Error('invalid_business_insight_origins');
 const origins=new Set(approvedLinkOrigins.map(origin=>{const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)throw Error('invalid_business_insight_origins');return origin;}));
 const buckets=new Map(groups.map(([id])=>[id,[]])),sources=array(business.office?.sources,100),seen=new Set(),officeLinks=new Set(),operatorRows=[];let skipped=0;
 const add=(group,row,key)=>{if(!row.title)return;const identity=hash([installationId,key]).slice(0,32);if(seen.has(identity))return;seen.add(identity);buckets.get(group).push({...row,id:identity});};
 const shell=(r,key,basis,source=null)=>{
  const c=currentness(r,source,now),e=typedEvidence(r,now),state=labels[r.status]??['unknown','Current result needs checking','neutral'];
  const row={id:'',title:clean(r.title,240),detail:clean(r.summary),business:clean(r.business,100)||null,state:{value:state[0],label:state[1],tone:state[2]},sourceState:clean(r.status,100)||null,recordedStatus:clean(r.recordedStatus)||null,nextActor:clean(r.assignedTo,100)||null,nextStep:clean(r.next)||null,sourceDate:time(r.observedAt,now),...c,links:safeLinks(r,origins),priority:priority(r,e,c.sourceStatus,now),responsibility:operatorRequest(r)?{role:'operator',basis:'server-bound-assistant-request',label:clean(r.responsibility.label,100)||'Operating partner'}:null,audienceReview:r.kind==='request'?{state:'unclassified',basis:'request-purpose-not-established'}:null,recordedAmount:['bill','payment'].includes(r.kind)?clean(r.amount,80)||null:null,evidence:{basis,businessOutcomeVerified:false,sourceRef:e?.sourceRef??null,recordRef:typeof r.id==='string'&&/^[-A-Za-z0-9_:/]{1,250}$/.test(r.id)?r.id:null,effectRef:null},dates:[],money:null};
  const date=anyTime(r.dueAt);if(date)row.dates.push({kind:'recorded-date',value:date,precision:date.length===10?'local-date':'unspecified',verified:false});
  if(['bill','payment'].includes(r.kind)&&amountDisplay(r.amount))row.money={display:amountDisplay(r.amount),kind:r.kind==='bill'?'recorded-bill-amount':'recorded-payment-note',meaning:r.kind==='bill'?'Amount recorded with this bill':'Amount recorded in a payment note; settlement not confirmed',currency:null,amountMinor:null,settlementVerified:false};
  if(e?.decision){row.state={value:'needs-decision',label:'Your decision is needed',tone:'attention'};row.evidence.basis='owner-decision';row.nextActor=e.nextActor||'Business owner';row.nextStep=clean(e.decision.prompt);return {row,group:'decisions'};}
  if(e?.outcome){const done=e.outcome.state==='completed';row.state={value:e.outcome.state,label:done?'Business result confirmed':e.outcome.state==='reply-sent'?'Reply sent; recipient acceptance not confirmed':'Business record updated',tone:'positive'};row.sourceDate=e.outcome.establishedAt;row.evidence={...row.evidence,basis:'verified-outcome',businessOutcomeVerified:done,effectRef:clean(e.outcome.reference,200)};row.priority=basePriority(4,'reference',['The saved confirmation establishes this result at its original date.']);return {row,group:'changes'};}
  return {row,group:['bill','payment'].includes(r.kind)?'money':['document','client'].includes(r.kind)?'review':'follow-through'};
 };
 for(const r of array(business.office?.items,160)){
  if(!r||typeof r!=='object'||r.installationId&&r.installationId!==installationId||!['bill','payment','document','request','client'].includes(r.kind)||typeof r.id!=='string'||r.id.length>250){skipped++;continue;}
  const {row,group}=shell(r,r.id,r.kind==='request'?'saved-request':'recorded-business-record',sourceFor(r,sources));
  const evidence=typedEvidence(r,now),materialImpact=!!evidence?.decision||!!(evidence?.current&&evidence.consequence);
  if(r.kind==='request'&&!materialImpact){
   if(row.title){const id=hash([installationId,['operator-request',r.id]]).slice(0,32);if(!seen.has(id)){seen.add(id);for(const link of row.links)officeLinks.add(link.href);operatorRows.push({...row,id,priority:basePriority(4,'reference',['The request’s audience and business purpose need operating-partner review before it can become owner-facing work.']),requestReference:r.requestReference?{requestId:requestRef(r.requestReference.requestId),conversationId:requestRef(r.requestReference.conversationId),turnId:requestRef(r.requestReference.turnId),createdAt:time(r.requestReference.createdAt,now),originalStatus:clean(r.requestReference.originalStatus,100)||null}:null});}}
   continue;
  }
  if(row.title){for(const link of row.links)officeLinks.add(link.href);add(group,row,['office',r.id]);}
 }
 for(const work of array(business.work,30)){
  if(!work||typeof work!=='object'||work.installationId&&work.installationId!==installationId)continue;
  // A business label cannot identify a preparation source: several programs can share it.
  const source=null;
  // Legacy compatibility groups repeat office rows. An exact admitted source link suppresses that duplicate, not a fuzzy title match.
  const notes=array(work.notes,112);for(const note of notes){
   if(!note||typeof note!=='object'||note.installationId&&note.installationId!==installationId)continue;
   const r={...note,summary:note.meaning,business:work.business,assignedTo:work.assignedTo,next:work.next,sourceCurrent:work.sourceCurrent,checkedAt:null,status:'recorded'};
   const {row}=shell(r,'','source-preparation',source);
   if(row.links.some(link=>officeLinks.has(link.href)))continue;
   row.state={value:'prepared',label:work.sourceCurrent===false?'Earlier information gathered':'Information gathered; checks still needed',tone:'neutral'};
   add('follow-through',row,['preparation',typeof work.id==='string'?work.id:clean(work.title),row.links[0]?.href??[row.title,row.sourceDate,row.detail]]);
  }
 }
 for(const r of array(business.documents,100)){
  if(!r||typeof r!=='object'||r.installationId&&r.installationId!==installationId)continue;
  const {row}=shell({...r,summary:r.qualification,observedAt:r.modifiedAt,status:'recorded'},'','document-reference');
  row.state={value:'reference',label:'Possible related record; match not confirmed',tone:'neutral'};
  if(!row.links.length||row.links.some(link=>officeLinks.has(link.href)))continue;
  add('review',row,['document-reference',row.links[0].href]);
 }
 for(const r of array(business.upcoming,30)){
  if(!r||typeof r!=='object'||r.installationId&&r.installationId!==installationId||!anyTime(r.at))continue;
  const {row}=shell({...r,summary:r.qualification,observedAt:r.observedAt,status:'recorded'},'','calendar-entry');
  row.state={value:'calendar-entry',label:'Calendar entry; participation not confirmed here',tone:'neutral'};
  row.dates=[{kind:'calendar-entry',value:r.at,precision:'instant',verified:false}];
  row.priority=basePriority(4,'reference',['This is a selected calendar entry, not an accepted obligation or confirmed participation.']);
  add('agenda',row,['calendar-entry',row.links[0]?.href??[row.title,r.at,r.business],r.at]);
 }
 const all=[...buckets.values()].flat().sort(compare),admitted=new Set(all.slice(0,maxRows).map(r=>r.id));
 const result={schema:'portal-business-insights.v1',installationId,policy:BUSINESS_INSIGHT_POLICY,sourceCheckedAt:time(business.sourceCheckedAt,now),coverage:{sourceAvailable:business.available===true,complete:false,message:clean(business.coverage,800)||'Only the connected saved business records are represented.',omitted:Math.max(0,all.length-maxRows),skipped},groups:groups.map(([id,title,purpose])=>{
  const rows=buckets.get(id).filter(r=>admitted.has(r.id)).sort(compare),dates=rows.map(r=>r.sourceDate).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b)),checks=rows.map(r=>r.checkedAt).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b));
  const sourceStatus=!rows.length?'unknown':rows.every(r=>r.sourceStatus==='current')?'current':rows.some(r=>r.sourceStatus==='stale')?'stale':rows.some(r=>r.sourceStatus==='unknown')?'unknown':'recorded';
  return {id,title,purpose,sourceStatus,sourceDate:dates.at(-1)??null,checkedAt:checks.at(-1)??null,priority:rows[0]?.priority??null,rows,emptyMessage:id==='decisions'?'No owner decision is listed in these connected records.':id==='changes'?'No confirmed business result is listed in these connected records.':'No qualified entries are listed in these connected records.'};
 })};
 const projection=includeOperatorWork?{...result,operatorWork:{schema:'portal-operator-work.v1',state:operatorRows.length?'audience-review-required':'no-retained-requests-in-this-snapshot',coverage:{complete:false,retained:operatorRows.length,omitted:Math.max(0,operatorRows.length-maxRows)},rows:operatorRows.sort(compare).slice(0,maxRows),message:'Retained for operating-partner audience review. No follow-up admission, running work or business completion is claimed.'}}:result;
 return {...projection,revision:hash(projection)};
}

export function selectBusinessInsightPriority(snapshot,{installationId,groupId}={}){
 if(snapshot?.schema!=='portal-business-insights.v1'||snapshot.installationId!==installationId||!groups.some(([id])=>id===groupId))return null;
 const group=snapshot.groups.find(g=>g.id===groupId);if(!group?.rows.length||!group.priority)return null;
 return structuredClone({priority:group.priority,sourceStatus:group.sourceStatus,sourceDate:group.sourceDate,checkedAt:group.checkedAt});
}
