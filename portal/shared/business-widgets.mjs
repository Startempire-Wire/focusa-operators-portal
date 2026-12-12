/** Public-safe widget definitions. No accounts, source locations, credentials or live values. */
export const BUSINESS_WIDGET_REGISTRY_VERSION=1;
const specs=[
 ['operating-partner','Your operating partner','See who is handling the business and the next verified step.','operating-plan','read-operating-plan','verified-open-commitments','count','Operating partner','/work'],
 ['needs-you','Needs you','Review decisions that only the owner can make.','owner-decisions','read-owner-decisions','verified-owner-decisions','count','Operating partner','/work?view=decisions'],
 ['agent-work','Work being handled','See source-backed progress, not merely a running agent.','work-ledger','read-work-ledger','verified-active-work','count','Work coordinator','/work'],
 ['deadlines','Dates to watch','See dates recorded in the approved work system.','deadline-register','read-deadline-register','verified-open-deadlines','count','Deadline coordinator','/work'],
 ['inbox','Email handling','See mail that needs handling after protected-mail rules.','mail-custody','read-mail-custody','verified-mail-needing-handling','count','Inbox partner','/work?view=incoming'],
 ['client-pipeline','New client opportunities','Track genuine opportunities, not contacts alone.','client-pipeline','read-client-pipeline','verified-open-opportunities','count','Client growth partner','/work?view=clients'],
 ['client-work','Client work','See active client services with their own records.','client-services','read-client-services','verified-active-services','count','Client service partner','/work?view=clients'],
 ['bookings','Appointments','See confirmed appointments and their current calendar match.','booking-calendar','read-booking-calendar','verified-upcoming-bookings','count','Scheduling partner','/work'],
 ['receivables','Money owed to you','Track customer invoices still owed to this business.','customer-invoices','read-customer-invoices','verified-receivables-balance','money','Collections partner','/money'],
 ['bills-payments','Bills and payments','Compare vendor bills with verified payment records.','vendor-bills-payments','read-vendor-bills-payments','verified-open-payables','money','Bills partner','/money'],
 ['cash-position','Available cash','Show a current bank balance, never a mail-alert estimate.','bank-balance','read-current-bank-balance','verified-bank-balance','money','Cash oversight partner','/money'],
 ['revenue','Revenue','Show recorded business revenue for a stated period.','revenue-ledger','read-revenue-ledger','verified-period-revenue','money','Revenue partner','/money'],
 ['expenses','Expenses','Show classified expenses for a stated period.','expense-ledger','read-expense-ledger','verified-period-expenses','money','Expense partner','/money'],
 ['payroll','Payroll','Distinguish prepared payroll from accepted payroll runs.','payroll-provider','read-payroll-runs','verified-payroll-runs-needing-action','count','Payroll partner','/work'],
 ['documents','Documents','Show files awaiting a verified client and service match.','document-register','read-document-register','verified-documents-needing-review','count','Document partner','/knowledge'],
 ['intake','New requests','Track received intake records, not just a form page opening.','intake-register','read-intake-register','verified-open-intake','count','Intake partner','/work?view=incoming'],
 ['reports','Your reports','Read verified published reports and their source dates.','sent-report-archive','read-sent-reports','verified-published-reports','count','Reporting partner','/briefings'],
 ['routines','Business routines','See how many assigned business routines are enabled, with their separate run results.','routine-catalog','read-enabled-business-routines','enabled-logical-business-routines','count','Routine supervisor','/work'],
 ['follow-ups','Follow-ups','Track promised next steps with a responsible person.','commitment-register','read-commitments','verified-open-follow-ups','count','Follow-up partner','/work'],
 ['sales-marketing','Sales and marketing','Show measured results from approved campaign records.','campaign-results','read-campaign-results','verified-qualified-leads','count','Sales and marketing partner','/work'],
 ['service-quality','Service quality','Track recorded service issues and verified resolutions.','service-quality-register','read-service-quality','verified-open-service-issues','count','Service quality partner','/work'],
 ['issues-recovery','Problems and repairs','Separate a confirmed failure from an unfinished check.','incident-recovery-ledger','read-incident-recovery','verified-open-incidents','count','Recovery partner','/work'],
 ['team-capacity','Team capacity','Show assigned work against recorded team availability.','team-capacity-register','read-team-capacity','verified-unassigned-work','count','Team coordinator','/work'],
 ['goals-health','Goals and progress','Compare measured results with approved business goals.','goal-results','read-goal-results','verified-goals-on-track','count','Operating partner','/work']
];
const metricLabels=['Open commitments','Decisions needing you','Active work','Open dated items','Active email work','Open opportunities','Active services','Confirmed appointments','Customer invoice balance','Vendor bill balance','Current bank balance','Revenue','Expenses','Payroll runs needing action','Files needing review','Open intake requests','Published reports','Enabled business routines','Open follow-ups','Qualified leads','Open service issues','Open incidents','Unassigned work','Goals on track'];
const periodTypes=new Set(['revenue','expenses','sales-marketing','service-quality','goals-health']);
// Maximum evidence age, not a polling schedule or an availability promise.
// A source-specific adapter may impose a tighter limit, never extend this one.
export const WIDGET_SOURCE_MAX_AGE_MS=Object.freeze({
 'operating-partner':900000,'needs-you':900000,'agent-work':300000,'deadlines':900000,
 inbox:300000,'client-pipeline':3600000,'client-work':1800000,bookings:900000,
 receivables:3600000,'bills-payments':3600000,'cash-position':900000,
 revenue:86400000,expenses:86400000,payroll:900000,documents:1800000,intake:300000,
 reports:86400000,routines:300000,'follow-ups':1800000,'sales-marketing':21600000,
 'service-quality':3600000,'issues-recovery':300000,'team-capacity':900000,'goals-health':86400000
});
export const BUSINESS_WIDGETS=Object.freeze(specs.map(([id,title,purpose,sourceKind,capability,meaning,format,operatorRole,href],index)=>Object.freeze({id,title,purpose,scope:'installation',sourceRequirement:Object.freeze({kind:sourceKind,capability,maxAgeMs:WIDGET_SOURCE_MAX_AGE_MS[id]}),capabilities:Object.freeze([capability]),metric:Object.freeze({label:metricLabels[index],meaning,format}),operatorRole,safeActions:Object.freeze([Object.freeze({id:'open-records',label:'Open records',href,requires:capability,effect:'read-only'})]),configFields:Object.freeze(['title','showMetric','collapsed',...(periodTypes.has(id)?['period']:[]),'limit','mobileLimit']),size:Object.freeze({minW:3,maxW:12,minH:2,maxH:12,defaultW:4,defaultH:3})})));
export const widgetDefinition=id=>BUSINESS_WIDGETS.find(d=>d.id===id)??null;
const clean=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!/[\x00-\x1f<>]/.test(v);
const fail=message=>{throw Object.assign(Error(message),{status:400});};
export function validateWidgetLayout(widgets){
 if(!Array.isArray(widgets)||widgets.length>24)fail('Use no more than 24 business cards.');const ids=new Set();
 for(const item of widgets){if(!item||typeof item!=='object'||Object.keys(item).sort().join(',')!=='config,h,id,typeId,w,x,y')fail('Some card settings could not be read.');const def=widgetDefinition(item.typeId);if(!def||!/^[-A-Za-z0-9_]{1,80}$/.test(item.id)||ids.has(item.id))fail('Choose a valid, unique business card.');ids.add(item.id);
  const {x,y,w,h}=item;if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||y>1000||w<def.size.minW||w>def.size.maxW||h<def.size.minH||h>def.size.maxH||x+w>12)fail('Keep each card inside the board and within its size limits.');
  const config=item.config;if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).some(k=>!def.configFields.includes(k)))fail('Only display settings can be changed here.');if(config.title!==undefined&&!clean(config.title,80)||['showMetric','collapsed'].some(k=>config[k]!==undefined&&typeof config[k]!=='boolean')||config.period!==undefined&&!['7d','30d','quarter','year'].includes(config.period)||['limit','mobileLimit'].some(key=>config[key]!==undefined&&(!Number.isInteger(config[key])||config[key]<1||config[key]>20)))fail('Check the card title, period and display settings.');
 }
 for(let a=0;a<widgets.length;a++)for(let b=a+1;b<widgets.length;b++){const x=widgets[a],y=widgets[b];if(x.x<y.x+y.w&&x.x+x.w>y.x&&x.y<y.y+y.h&&x.y+x.h>y.y)fail('Move cards so they do not overlap.');}
 return structuredClone(widgets);
}
export function defaultWidgetLayout(types=BUSINESS_WIDGETS.map(d=>d.id)){return validateWidgetLayout(types.map((typeId,i)=>({id:'card-'+typeId,typeId,x:(i%3)*4,y:Math.floor(i/3)*3,w:4,h:3,config:{}})));}
/** Safe routine metadata, never raw scheduler definitions or unrelated jobs. */
export function normalizeRoutineDetails(raw,{now=Date.now()}={}){
 const number=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000,time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now+60000;
 if(!raw||raw.schema!=='business-routine-catalog.v1'||typeof raw.complete!=='boolean'||!time(raw.observedAt)||!Array.isArray(raw.routines)||raw.routines.length<1||raw.routines.length>100)return null;
 const fields=['totalRoutines','enabledRoutines','disabledRoutines','unknownRoutines','totalJobs','coveredJobs','enabledJobs','disabledJobs','missingJobs'];if(fields.some(key=>!number(raw[key]))||raw.totalRoutines!==raw.routines.length||raw.enabledRoutines+raw.disabledRoutines+raw.unknownRoutines!==raw.totalRoutines||raw.enabledJobs+raw.disabledJobs!==raw.coveredJobs||raw.coveredJobs+raw.missingJobs!==raw.totalJobs)return null;
 const seen=new Set(),routines=[];for(const row of raw.routines){if(!row||!/^[-A-Za-z0-9_:]{1,120}$/.test(row.id)||seen.has(row.id)||!clean(row.label,100)||![true,false,null].includes(row.enabled)||!['any','all'].includes(row.enabledWhen)||!Array.isArray(row.jobs)||!row.jobs.length||row.jobs.length>10||!['jobCount','enabledJobCount','disabledJobCount','missingJobCount'].every(k=>number(row[k]))||row.jobCount!==row.jobs.length||row.enabledJobCount+row.disabledJobCount+row.missingJobCount!==row.jobCount)return null;seen.add(row.id);
  const jobs=[];for(const job of row.jobs){if(!job||!clean(job.label,140)||![true,false,null].includes(job.enabled))return null;jobs.push({label:job.label,enabled:job.enabled,lastRunAt:time(job.lastRunAt)?job.lastRunAt:null,lastRunStatus:['ok','error','skipped','running','success','completed','failed','not-recorded'].includes(job.lastRunStatus)?job.lastRunStatus:'not-recorded',lastDeliveryStatus:['delivered','not-delivered','not-requested','unknown','not-recorded'].includes(job.lastDeliveryStatus)?job.lastDeliveryStatus:'not-recorded'});}
  const yes=jobs.filter(j=>j.enabled===true).length,no=jobs.filter(j=>j.enabled===false).length,missing=jobs.length-yes-no,enabled=missing?null:row.enabledWhen==='all'?yes===jobs.length:yes>0;if(yes!==row.enabledJobCount||no!==row.disabledJobCount||missing!==row.missingJobCount||enabled!==row.enabled)return null;
  routines.push({id:row.id,label:row.label,enabled:row.enabled,enabledWhen:row.enabledWhen,jobCount:row.jobCount,enabledJobCount:yes,disabledJobCount:no,missingJobCount:missing,jobs});
 }
 if(routines.filter(r=>r.enabled===true).length!==raw.enabledRoutines||routines.filter(r=>r.enabled===false).length!==raw.disabledRoutines||routines.filter(r=>r.enabled===null).length!==raw.unknownRoutines||routines.reduce((n,r)=>n+r.jobCount,0)!==raw.totalJobs||routines.reduce((n,r)=>n+r.enabledJobCount,0)!==raw.enabledJobs||routines.reduce((n,r)=>n+r.disabledJobCount,0)!==raw.disabledJobs||raw.complete&&(raw.missingJobs!==0||raw.unknownRoutines!==0))return null;
 const result={schema:raw.schema,observedAt:raw.observedAt,complete:raw.complete,...Object.fromEntries(fields.map(k=>[k,raw[k]])),routines};if(raw.attention&&number(raw.attention.count)&&time(raw.attention.observedAt))result.attention={count:raw.attention.count,observedAt:raw.attention.observedAt,state:now-Date.parse(raw.attention.observedAt)<=WIDGET_SOURCE_MAX_AGE_MS.routines?'current':'stale'};return result;
}
export function normalizeWidgetSource(typeId,raw,{now=Date.now(),config={}}={}){
 const def=widgetDefinition(typeId);if(!def)fail('That business card is not available.');
 const result={sourceStatus:'not-connected',sourceMessage:'The operating partner needs to set up this business connection before the card can be used.',metric:{...def.metric,value:null,currency:null,qualifier:'Not connected'},observedAt:null,verifiedAt:null,sourceDate:null,evidence:[],actions:def.safeActions.map(a=>({...a,available:false})),sourceVerified:false};
 if(!raw||typeof raw!=='object')return result;
 const states={current:'current',stale:'stale',error:'error',unknown:'unknown','not-connected':'not-connected'};const state=states[raw.state]??'unknown';result.sourceStatus=state;result.sourceMessage=state==='stale'?'These records need a fresh check.':state==='error'?'This business connection could not be checked.':state==='unknown'?'The current result has not been confirmed.':result.sourceMessage;
 const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now+60000;
 if(typeof raw.sourceDate==='string'&&raw.sourceDate.length<=40&&Number.isFinite(Date.parse(raw.sourceDate)))result.sourceDate=raw.sourceDate;
 if(validTime(raw.observedAt))result.observedAt=raw.observedAt;if(validTime(raw.verifiedAt))result.verifiedAt=raw.verifiedAt;
 const evidence=Array.isArray(raw.evidence)?raw.evidence.slice(0,8).filter(e=>e&&Object.keys(e).sort().join(',')==='kind,label,reference'&&e.kind===def.sourceRequirement.kind&&clean(e.label,100)&&typeof e.reference==='string'&&/^[A-Za-z0-9][-A-Za-z0-9:._/]{0,249}$/.test(e.reference)&&!e.reference.includes('://')):[];
 const value=raw.value,number=typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER&&(def.metric.format==='money'||Number.isSafeInteger(value)&&value>=0),currency=def.metric.format!=='money'||typeof raw.currency==='string'&&/^[A-Z]{3}$/.test(raw.currency);
 const period=periodTypes.has(typeId)?config.period??'30d':null;
 const routineDetails=typeId==='routines'?normalizeRoutineDetails(raw.routineDetails,{now}):null;if(typeId==='routines')result.routineDetails=routineDetails;
 const provenance=(typeId!=='routines'||routineDetails?.complete===true&&routineDetails.enabledRoutines===raw.value&&routineDetails.observedAt===result.observedAt)&&(!period||raw.period===period)&&state==='current'&&raw.capability===def.sourceRequirement.capability&&raw.meaning===def.metric.meaning&&number&&currency&&result.observedAt&&result.verifiedAt&&Date.parse(result.verifiedAt)>=Date.parse(result.observedAt)-60000&&evidence.length>0;
 const fresh=now-Date.parse(result.observedAt)<=def.sourceRequirement.maxAgeMs&&now-Date.parse(result.verifiedAt)<=def.sourceRequirement.maxAgeMs;
 const qualified=provenance&&fresh;
 if(qualified){result.metric={...def.metric,value,currency:def.metric.format==='money'?raw.currency:null,qualifier:'Verified from the connected business source'+(period?' · '+({ '7d':'last 7 days','30d':'last 30 days',quarter:'this quarter',year:'this year'}[period]):'')};if(typeId==='inbox')result.metric.qualifier='Active saved email work only; not unread mail or held owner reviews.';if(typeId==='routines')result.metric.qualifier='Schedules are enabled. Each routine’s results are checked separately.';result.evidence=structuredClone(evidence);result.actions=def.safeActions.map(a=>({...a,available:true}));result.sourceVerified=true;result.sourceMessage='Checked against the connected business records.';}else if(provenance&&!fresh){result.sourceStatus='stale';result.sourceMessage='These records need a fresh check.';result.metric.qualifier='Needs a fresh check';}else if(state==='current'){result.sourceStatus='unknown';result.sourceMessage='The source did not provide enough evidence for this number.';result.metric.qualifier='Needs checking';}else result.metric.qualifier=state==='not-connected'?'Not connected':'Needs checking';
 return result;
}
