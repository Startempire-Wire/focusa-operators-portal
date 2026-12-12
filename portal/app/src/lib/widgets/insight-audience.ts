import type{BusinessInsightRow}from'./business-insights';

/** Display-only binding supplied by an authenticated installation projection.
 * Never construct it from names, titles, public branding or a matching function label. */
export type InsightResponsibilityBinding={installationId:string;rowId:string;functionId:string;role:'operator'|'operating-partner'|'owner'|'other';label:string;established:boolean};
/** Stable read-only subset of the recovery reader; this does not define its write schema. */
export type InsightRecoveryRead={schema:'portal-operator-recovery.v1';installationId:string;functions:readonly{id:string;checkedAt:string|null;assignedPartner:{label:string;receiptState:'not-requested'|'accepted'|'uncertain'|'working';requestedAt:string|null}}[]};
export type InsightAudienceContext={audience?:'business'|'operator';installationId?:string;binding?:InsightResponsibilityBinding|null;recovery?:InsightRecoveryRead|null;now?:number};
export type InsightAudienceView={stateLabel:string;nextHeading:string|null;nextActor:string|null;nextStep:string|null;ownerAction:boolean;operatorFollowUp:{label:string;partnerLabel:string;receiptState:'unknown'|'not-requested'|'accepted'|'uncertain'|'working';receiptAt:string|null;observedAt:string|null}|null;original:{stateLabel:string;sourceState:string|null;recordedStatus:string|null;sourceDate:string|null;checkedAt:string|null;nextActor:string|null;nextStep:string|null}};
const identifier=(value:unknown,max=120):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\x00-\x20<>]/.test(value);
const timestamp=(value:string|null|undefined,now:number)=>value&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=now+60000?value:null;
const label=(value:string|null|undefined,fallback:string)=>typeof value==='string'&&value.trim()?value:fallback;

/** Reword only exact typed display states. Business facts, urgency, dates and actions
 * remain in the original row. This function never reads, queues, retries or repairs. */
export function insightAudience(row:BusinessInsightRow,context:InsightAudienceContext={}):InsightAudienceView {
 const original={stateLabel:label(row.state?.label,'Status not confirmed'),sourceState:row.sourceState??null,recordedStatus:row.recordedStatus??null,sourceDate:row.sourceDate??null,checkedAt:row.checkedAt??null,nextActor:row.nextActor??null,nextStep:row.nextStep??null};
 const ownerDecision=row.evidence?.basis==='owner-decision'&&row.state?.value==='needs-decision'&&row.priority?.level==='decision';
 const base:InsightAudienceView={stateLabel:original.stateLabel,nextHeading:row.nextActor||row.nextStep?'Recorded next step':null,nextActor:original.nextActor,nextStep:original.nextStep,ownerAction:ownerDecision,operatorFollowUp:null,original};
 if(context.audience==='operator')return base;
 if(ownerDecision)return {...base,nextHeading:'Your decision',stateLabel:original.stateLabel};
 if(row.evidence?.basis==='verified-outcome')return base;
 const wording:Record<string,string>={failed:'Request result not confirmed',needs_verification:'Current result not confirmed',review_needed:'Record match not confirmed',recorded:'Saved information; result not confirmed',response_ready:'Response prepared; result not confirmed',working:'Progress recorded; current result not confirmed',prepared:'Information prepared; result not confirmed'};
 base.stateLabel=wording[row.state?.value]??original.stateLabel;
 const assigned=row.responsibility?.role==='operator'&&row.responsibility?.basis==='server-bound-assistant-request';
 if(assigned){const partnerLabel=label(row.responsibility?.label,'Operating partner');base.nextHeading='Operating partner follow-up';base.nextActor=partnerLabel;base.operatorFollowUp={label:'Follow-up acceptance not confirmed',partnerLabel,receiptState:'unknown',receiptAt:null,observedAt:null};}
 const binding=context.binding,installationId=context.installationId;
 // A broad function repair is not proof that a particular matter belongs to it.
 if(!identifier(installationId)||!binding||binding.established!==true||!['operator','operating-partner'].includes(binding.role)||binding.installationId!==installationId||binding.rowId!==row.id||!identifier(binding.functionId))return base;
 const partnerLabel=label(binding.label,'Operating partner');
 base.nextHeading='Operating partner follow-up';base.nextActor=partnerLabel;
 base.operatorFollowUp={label:'Follow-up acceptance not confirmed',partnerLabel,receiptState:'unknown',receiptAt:null,observedAt:null};
 const recovery=context.recovery,now=context.now??Date.now();
 if(!Number.isFinite(now)||recovery?.schema!=='portal-operator-recovery.v1'||recovery.installationId!==installationId||!Array.isArray(recovery.functions)||recovery.functions.length>100)return base;
 const functions:InsightRecoveryRead['functions']=recovery.functions;
 const matches=functions.filter(item=>item?.id===binding.functionId);
 if(matches.length!==1)return base;
 const item=matches[0],partner=item.assignedPartner;
 if(!partner||!['not-requested','accepted','uncertain','working'].includes(partner.receiptState))return base;
 const receiptAt=timestamp(partner.requestedAt,now),observedAt=timestamp(item.checkedAt,now);
 if(partner.receiptState==='not-requested'){if(observedAt)base.operatorFollowUp={label:'No accepted follow-up is recorded',partnerLabel,receiptState:'not-requested',receiptAt:null,observedAt};return base;}
 // No accepted/progress claim without dated admission evidence. A deterministic
 // probe's own 'working' businessStatus is deliberately not read here.
 if(!receiptAt||!observedAt||Date.parse(observedAt)<Date.parse(receiptAt))return base;
 const messages={accepted:'Follow-up request accepted',uncertain:'Follow-up request not confirmed',working:'Follow-up last reported in progress'};
 base.operatorFollowUp={label:messages[partner.receiptState],partnerLabel,receiptState:partner.receiptState,receiptAt,observedAt};
 return base;
}
