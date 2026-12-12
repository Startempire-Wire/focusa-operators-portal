/** Read-only projection of already admitted business records. No provider calls,
 * predictions, authority grants, source refreshes or new business obligations.
 */
const stamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?value:null;
const text=(value,max=1200)=>typeof value==='string'?value.slice(0,max):'';
const validScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const invalid=()=>{throw Object.assign(Error('The admitted business evidence contains malformed or ambiguous records. No partial readiness view was created.'),{code:'invalid_control_response',status:502});};
const secretKey=key=>/(?:^|[-_])(?:token|access_token|api_key|secret|password|code|signature|credential|authorization)(?:$|[-_])/i.test(key);
function safeHref(value){
 if(typeof value!=='string'||value.length>1000||/[\u0000-\u0020<>\\]/.test(value))return null;
 if(/^\/(?!\/)[A-Za-z0-9/_~.-]+$/.test(value))return /^\/api(?:\/|$)/.test(value)?null:value;
 try{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password)return null;
  if([...url.searchParams.keys()].some(secretKey))return null;
  let hash;try{hash=decodeURIComponent(url.hash);}catch{return null;}
  if(/[?&#](?:[-\w]*(?:token|secret|password|signature|credential|authorization)|api_key|code)=/i.test(hash))return null;
  return url.href;
 }catch{return null;}
}
export function buildBusinessOutlookEvidence(records,{now=Date.now(),horizonDays=30}={}){
 if(records?.schema!=='portal-business-records.v1'||typeof records.installationId!=='string'||!records.installationId||!validScope(records.saveScope)||!Array.isArray(records.work)||!Array.isArray(records.upcoming)||!Array.isArray(records.office?.sources)||![7,30,90].includes(horizonDays)||!Number.isFinite(now)||!Number.isFinite(now+horizonDays*86400000))invalid();
 const scope=row=>{if(!plain(row)||row.installationId!==undefined&&row.installationId!==records.installationId)invalid();};
 const requiredText=(row,key,max)=>{if(typeof row[key]!=='string'||!row[key].trim()||row[key].length>max)invalid();};
 const optionalText=(row,keys)=>{for(const key of keys)if(row[key]!==undefined&&row[key]!==null&&typeof row[key]!=='string')invalid();};
 const currentFlag=row=>{if(row.sourceCurrent!==undefined&&typeof row.sourceCurrent!=='boolean')invalid();};
 const sourceIds=new Set(),reviewIds=new Set();
 for(const row of records.office.sources){scope(row);requiredText(row,'id',120);requiredText(row,'label',180);if(sourceIds.has(row.id))invalid();sourceIds.add(row.id);optionalText(row,['state','checkedAt','expiresAt','message']);}
 for(const row of records.work){
  scope(row);requiredText(row,'id',180);requiredText(row,'title',240);if(reviewIds.has(row.id))invalid();reviewIds.add(row.id);currentFlag(row);optionalText(row,['business','status','summary']);
  if(row.notes!==undefined&&!Array.isArray(row.notes))invalid();
  for(const note of row.notes??[]){scope(note);requiredText(note,'title',500);optionalText(note,['meaning','observedAt','href']);}
 }
 for(const row of records.upcoming){scope(row);requiredText(row,'title',500);if(!stamp(row.at))invalid();currentFlag(row);optionalText(row,['business','qualification','href']);}
 const sources=records.office.sources.slice(0,40).map(source=>{
  const checkedAt=stamp(source.checkedAt),expiresAt=stamp(source.expiresAt);
  let state=['current','recorded','stale','delayed','unavailable','paused','pending','updating'].includes(source.state)?source.state:'unknown';
  if(checkedAt&&Date.parse(checkedAt)>now+60000)state='unknown';
  else if(['current','recorded','pending','updating'].includes(state)&&(!checkedAt||!expiresAt))state='unknown';
  else if(expiresAt&&Date.parse(expiresAt)<=now&&['current','recorded','pending','updating'].includes(state))state='stale';
  return{id:source.id,label:source.label,state,checkedAt,expiresAt,message:text(source.message)};
 });
 const end=now+horizonDays*86400000,seen=new Map(),allUpcoming=[];
 for(const row of records.upcoming){
  const key=JSON.stringify([row.title,Date.parse(row.at),row.business??'']);
  const signature=JSON.stringify([row.sourceCurrent??false,row.qualification??'',row.href??null]);
  if(seen.has(key)){if(seen.get(key)!==signature)invalid();continue;}seen.set(key,signature);
  if(Date.parse(row.at)>now&&Date.parse(row.at)<=end)allUpcoming.push(row);
 }
 allUpcoming.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
 const commitments=allUpcoming.slice(0,12).map((row,index)=>({id:'appointment-'+index,title:row.title,business:text(row.business,180),at:row.at,sourceCurrent:row.sourceCurrent===true,qualification:text(row.qualification)||'Recorded appointment; current provider state still needs checking.',href:safeHref(row.href)}));
 const reviews=records.work.slice(0,8).map(row=>({id:row.id,business:text(row.business,180),title:row.title,status:text(row.status,240),summary:text(row.summary),sourceCurrent:row.sourceCurrent===true,classification:'source-review',businessOutcomeClaimed:false,notesInReview:row.notes?.length??0,notesOmitted:Math.max(0,(row.notes?.length??0)-4),notes:(row.notes??[]).slice(0,4).map(note=>({title:note.title,meaning:text(note.meaning),observedAt:stamp(note.observedAt),href:safeHref(note.href)}))}));
 return{schema:'portal-outlook-evidence.v1',installationId:records.installationId,saveScope:records.saveScope,checkedAt:new Date(now).toISOString(),sourceCheckedAt:stamp(records.sourceCheckedAt),horizonDays,available:records.available===true,current:records.current===true,coverage:{complete:false,scope:'connected-business-records',message:text(records.recordCoverage?.message)||'Only the connected business records are included. Missing items are not a business-wide all-clear.'},sources,sourceCount:records.office.sources.length,sourcesOmitted:Math.max(0,records.office.sources.length-sources.length),reviews,reviewsInSnapshot:records.work.length,reviewsOmitted:Math.max(0,records.work.length-reviews.length),commitments,commitmentsInWindow:allUpcoming.length,commitmentsOmitted:Math.max(0,allUpcoming.length-commitments.length),predictionAuthority:false};
}

/** Compare opaque admitted view identities; this never authorizes a read or role. */
export function assertBusinessOutlookEvidenceScope(previous,next){
 const scoped=value=>value?.schema==='portal-outlook-evidence.v1'&&typeof value.installationId==='string'&&!!value.installationId&&validScope(value.saveScope);
 if(!scoped(next)||previous!==null&&(!scoped(previous)||next.installationId!==previous.installationId||next.saveScope!==previous.saveScope))invalid();
 return next;
}
