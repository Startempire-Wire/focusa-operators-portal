/** Display contract from the source-qualified portal-business-insights.v1 projection.
 * No source discovery, task authority, confidence scoring or outcome inference. */
export type InsightGroupId='decisions'|'follow-through'|'agenda'|'money'|'changes'|'review';
export type InsightSourceStatus='current'|'recorded'|'stale'|'unknown';
export type InsightPriority={rank:0|1|2|3|4;level:'decision'|'time-sensitive'|'needs-check'|'in-progress'|'reference';reasons:string[];dueAt:string|null;dueBasis:'verified'|'recorded'|null};
export type InsightEvidenceBasis='recorded-business-record'|'saved-request'|'source-preparation'|'calendar-entry'|'document-reference'|'verified-outcome'|'owner-decision';
export type BusinessInsightRow={
 id:string;title:string;detail:string;business?:string|null;
 responsibility?:{role:'operator';basis:'server-bound-assistant-request';label:string}|null;
 audienceReview?:{state:'unclassified';basis:'request-purpose-not-established'}|null;
 recordedAmount?:string|null;
 sourceState?:string|null;recordedStatus?:string|null;
 dates?:{kind:'recorded-date'|'calendar-entry';value:string;precision:'local-date'|'unspecified'|'instant';verified:false}[];
 money?:{display:string;meaning:string;kind?:string;currency:null;amountMinor:null;settlementVerified:false}|null;
 state:{value:string;label:string;tone:string};
 nextActor:string|null;nextStep:string|null;
 sourceDate:string|null;checkedAt:string|null;sourceStatus:InsightSourceStatus;
 links:{label:string;href:string;mediaType?:string;fileName?:string;service?:string}[];priority:InsightPriority;
 evidence:{basis:InsightEvidenceBasis;businessOutcomeVerified:boolean};
};
export type BusinessInsightGroup={id:InsightGroupId;title:string;purpose:string;sourceStatus:InsightSourceStatus;sourceDate:string|null;checkedAt:string|null;priority:InsightPriority|null;rows:BusinessInsightRow[];emptyMessage:string};
export type BusinessOperatorWork={schema:'portal-operator-work.v1';state:'audience-review-required'|'no-retained-requests-in-this-snapshot';coverage:{complete:false;retained:number;omitted:number};rows:(BusinessInsightRow&{requestReference:{requestId:string|null;conversationId:string|null;turnId:string|null;createdAt:string|null;originalStatus:string|null}|null})[];message:string};
export type BusinessInsightSnapshot={operatorWork?:BusinessOperatorWork;schema:'portal-business-insights.v1';installationId:string;revision:string;coverage:unknown;sourceCheckedAt:string|null;groups:BusinessInsightGroup[]};

export function insightDate(value:string|null|undefined,locale='en-US',timeZone='UTC'):string {
 if(!value||!Number.isFinite(Date.parse(value)))return 'Not recorded';
 if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const date=new Date(value+'T12:00:00Z');
  if(date.toISOString().slice(0,10)!==value)return 'Date not confirmed';
  try{return new Intl.DateTimeFormat(locale,{timeZone:'UTC',year:'numeric',month:'short',day:'numeric'}).format(date);}catch{return 'Date display is unavailable';}
 }
 try{return new Intl.DateTimeFormat(locale,{timeZone,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));}catch{return 'Date display is unavailable';}
}
export function insightSourceLabel(status:InsightSourceStatus):string {
 return ({current:'Connected records checked',recorded:'Saved information',stale:'Earlier information',unknown:'Information not confirmed'})[status]??'Information not confirmed';
}
export function insightEvidenceLabel(basis:InsightEvidenceBasis):string {
 return ({'recorded-business-record':'Saved business record','saved-request':'Saved request','source-preparation':'Prepared information','calendar-entry':'Calendar entry','document-reference':'Document reference','verified-outcome':'Checked result','owner-decision':'Recorded owner decision'})[basis]??'Source not confirmed';
}
export function unconfirmedCompletion(row:BusinessInsightRow):boolean {
 return !row.evidence?.businessOutcomeVerified&&/^(?:complete|completed|done|finished|resolved|delivered|sent|paid|filed|closed)$/i.test(row.state?.value??'');
}
export function insightTone(row:BusinessInsightRow):'neutral'|'info'|'warning'|'positive' {
 const tone=row.state?.tone;
 if(tone==='warning'||tone==='attention')return 'warning';
 if(tone==='info')return 'info';
 if((tone==='positive'||tone==='success')&&row.evidence?.businessOutcomeVerified)return 'positive';
 return 'neutral';
}
/** Links are navigation only. Approved external origins must be supplied by the installation. */
export function insightHref(value:string|undefined,approvedOrigins:readonly string[]=[]):string|null {
 if(!value||/[\u0000-\u0020\\]/.test(value)||/%(?:2e|2f|5c)/i.test(value))return null;
 try{
  const url=new URL(value,'https://office.invalid');
  if(url.username||url.password||[...url.searchParams.keys()].some(key=>/token|secret|password|authorization|signature|jwt|credential/i.test(key))||/token=|secret=|password=|authorization=/i.test(decodeURIComponent(url.hash)))return null;
  if(value.startsWith('/')&&!value.startsWith('//'))return /^\/(today|work|money|briefings|knowledge|search|talk|help|conversations|actions|activity)(\/|$)/.test(url.pathname)?url.pathname+url.search+url.hash:null;
  if(url.protocol!=='https:'||!approvedOrigins.includes(url.origin))return null;
  return approvedOrigins.some(origin=>{try{return new URL(origin).origin===origin;}catch{return false;}})?url.href:null;
 }catch{return null;}
}

/** A recorded sheet date may have been converted to midnight: never invent a local hour. */
export function insightRecordedDate(value:string|null|undefined,locale='en-US'):string {
 if(!value||!/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value))return 'Date not confirmed';
 return insightDate(value.slice(0,10),locale,'UTC');
}
