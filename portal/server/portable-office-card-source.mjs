/** Automatic read-only office cards from existing canonical local records.
 * No provider, model, manual KPI entry, installation discovery or file writes.
 */
import {openSync,closeSync,fstatSync,readSync,readdirSync,realpathSync,lstatSync,constants} from 'node:fs';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {validateBusinessSourceBinding} from './business-source-bindings.mjs';
import {verifyBusinessSourceRoot} from './portable-business-sources.mjs';
import {normalizeMail} from './business-source-normalizers.mjs';
import {widgetDefinition} from '../shared/business-widgets.mjs';

const ID=/^[a-f0-9]{12,32}$/;
const ACTIVE=new Set(['queued','normal','booking_review','normal_claimed']);
const RECONCILE=new Set(['unknown','sending','sent_unverified','verified_pending_labels']);
const OTHER=new Set(['hold','verified','ignored','normal_done','unavailable','historical']);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const count=v=>Number.isSafeInteger(v)&&v>=0;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
function relativePath(v){return typeof v==='string'&&v&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..');}
function validateSources(value){
 if(!object(value)||Object.keys(value).some(k=>!['custody','documents','reports'].includes(k)))fail('invalid_office_card_sources');
 for(const [kind,v]of Object.entries(value)){
  if(kind==='reports'){if(!object(v)||Object.keys(v).join(',')!=='kind'||v.kind!=='published-report-library-v1')fail('invalid_office_report_source');continue;}
  const keys=kind==='custody'?['path','accountPath']:['path'];
  if(!object(v)||Object.keys(v).sort().join(',')!==keys.sort().join(',')||Object.values(v).some(p=>!relativePath(p)))fail('invalid_office_card_path');
 }
 return structuredClone(value);
}
function safePath(binding,path,directory=false){
 if(realpathSync(binding.root)!==binding.root||lstatSync(binding.root).isSymbolicLink()||realpathSync(path)!==path)throw Error('office_card_root_changed');
 const stat=lstatSync(path);if(stat.isSymbolicLink()||!(directory?stat.isDirectory():stat.isFile()))throw Error('office_card_source_type');
}
function jsonFile(binding,path,max=2000000){
 safePath(binding,path);const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{if(fstatSync(fd).size>max)throw Error('office_card_source_bound');const bytes=Buffer.alloc(max+1);let n=0;while(n<bytes.length){const size=readSync(fd,bytes,n,bytes.length-n,null);if(!size)break;n+=size;}if(n>max)throw Error('office_card_source_bound');return JSON.parse(bytes.subarray(0,n).toString('utf8'));}finally{closeSync(fd);}
}
function custodyRead(binding,source,time){
 // The native custody DB has no account column. Verify its existing producer's
 // explicit account state under the same admitted root before opening the DB.
 const account=jsonFile(binding,resolve(binding.root,source.accountPath));
 if(account?.account!==binding.account)throw Error('office_card_account_mismatch');
 const path=resolve(binding.root,source.path);safePath(binding,path);
 const db=new DatabaseSync(path,{readOnly:true});
 try{db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=100');const groups=db.prepare('SELECT state,COUNT(*) AS count,MAX(updated) AS updated FROM messages GROUP BY state').all();return {account:binding.account,complete:true,observedAt:new Date(time).toISOString(),groups};}finally{db.close();}
}
function documentRead(binding,source,time){
 const path=resolve(binding.root,source.path);safePath(binding,path,true);
 const names=readdirSync(path).filter(n=>/^[a-f0-9]{12,32}\.json$/.test(n));
 if(names.length>4096)throw Error('office_card_receipt_bound');
 let reviews=0,invalid=0,records=0,oldestReview=null;
 for(const name of names){
  try{
   const raw=jsonFile(binding,resolve(path,name),300000);
   if(!object(raw)||raw.account!==binding.account||raw.sourceMessageId!==name.slice(0,-5)||typeof raw.classification!=='string'||!raw.classification.trim())throw Error('office_card_receipt_scope');
   records++;
   // The source is the published document-matching review register, not all
   // mail/documents/clients. Other classified receipt kinds cannot become files.
   const typedReview=raw.actions?.documentTwin?.state==='review-required-scope-not-verified';
   if(raw.classification!=='tax_document_attachment'&&!typedReview)continue;
   // The existing tax-mail decoder is a compatibility adapter. The typed
   // matching-review action is business-neutral (not a guessed industry label).
   const item=raw.classification==='tax_document_attachment'?normalizeMail(raw,time,binding):
    typeof raw.completedAt==='string'&&Number.isFinite(Date.parse(raw.completedAt))&&Date.parse(raw.completedAt)<=time+60000?{status:'review_needed',observedAt:new Date(Date.parse(raw.completedAt)).toISOString()}:null;
   if(!item)throw Error('office_card_document_record');
   if(item.status==='review_needed'){reviews++;if(!oldestReview||Date.parse(item.observedAt)<Date.parse(oldestReview))oldestReview=item.observedAt;}
  }catch{invalid++;}
 }
 return {account:binding.account,complete:invalid===0,observedAt:new Date(time).toISOString(),records,reviews,invalid,oldestReview};
}
function qualified(type,value,observedAt,sourceDate,label,details){
 const d=widgetDefinition(type);return {state:'current',capability:d.sourceRequirement.capability,meaning:d.metric.meaning,value,observedAt,verifiedAt:observedAt,...sourceDate?{sourceDate}:{},evidence:[{kind:d.sourceRequirement.kind,label,reference:'office-register:'+type}],officeDetails:details};
}
function validObservation(value,time,maxAge){return typeof value==='string'&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=time+60000&&time-Date.parse(value)<=maxAge;}
function projectCustody(raw,binding,time){
 const type='inbox',maxAge=widgetDefinition(type).sourceRequirement.maxAgeMs;
 if(raw?.account!==binding.account||raw.complete!==true||!Array.isArray(raw.groups)||raw.groups.length>30||!validObservation(raw.observedAt,time,maxAge))return {state:'unknown'};
 let active=0,reconciliation=0,held=0,total=0,latest=null;const seen=new Set();
 for(const row of raw.groups){
  if(!object(row)||typeof row.state!=='string'||seen.has(row.state)||!count(row.count)||!ACTIVE.has(row.state)&&!RECONCILE.has(row.state)&&!OTHER.has(row.state))return {state:'unknown'};
  seen.add(row.state);total+=row.count;if(total>20000)return {state:'unknown'};
  if(ACTIVE.has(row.state))active+=row.count;else if(RECONCILE.has(row.state))reconciliation+=row.count;else if(row.state==='hold')held+=row.count;
  if(row.updated!==null&&row.updated!==undefined){if(typeof row.updated!=='number'||!Number.isFinite(row.updated)||row.updated<0||row.updated*1000>time+60000)return {state:'unknown'};const at=new Date(row.updated*1000).toISOString();if(!latest||Date.parse(at)>Date.parse(latest))latest=at;}
 }
 return qualified(type,active+reconciliation,raw.observedAt,latest,'Active email work; protected holds and history excluded',{
  scope:'managed-email-work',active,reconciliation,heldOutsideMetric:held,
  completedOrParked:total-active-reconciliation-held,
  meaning:'Current saved handling and send-reconciliation work only; not Gmail unread mail, held owner decisions or completed replies.'
 });
}
function projectDocuments(raw,binding,time){
 if(raw?.account!==binding.account||!count(raw.reviews)||!count(raw.records)||!count(raw.invalid)||raw.reviews>raw.records||!validObservation(raw.observedAt,time,widgetDefinition('documents').sourceRequirement.maxAgeMs))return {state:'unknown'};
 const details={scope:'saved-document-matching-reviews',confirmedReviews:raw.reviews,sourceRecords:raw.records,incompleteRecords:raw.invalid,meaning:'Saved document matching flags only; not every client file or a completed client service.'};
 if(raw.oldestReview!==null&&raw.oldestReview!==undefined&&(!Number.isFinite(Date.parse(raw.oldestReview))||Date.parse(raw.oldestReview)>time+60000))return {state:'unknown'};
 if(raw.complete!==true||raw.invalid)return {state:'unknown',observedAt:raw.observedAt,...raw.oldestReview?{sourceDate:raw.oldestReview}:{},officeDetails:details};
 return qualified('documents',raw.reviews,raw.observedAt,raw.oldestReview,'Saved documents needing client/service matching review',details);
}
function projectReports(raw,binding,time){
 if(raw?.installationId!==binding.installationId||raw.account!==binding.account||raw.requestActor!==binding.requestActor||raw.response?.status!==200)return {state:'unknown'};
 const body=raw.response.body;
 if(!object(body)||!count(body.total)||body.omitted!==0||!Array.isArray(body.reports)||body.reports.length>90||body.reports.length>body.total||!validObservation(body.checkedAt,time,widgetDefinition('reports').sourceRequirement.maxAgeMs))return {state:'unknown'};
 let latest=null;
 for(const row of body.reports){if(typeof row?.sentAt!=='string'||!Number.isFinite(Date.parse(row.sentAt))||Date.parse(row.sentAt)>time+60000)return {state:'unknown'};if(!latest||Date.parse(row.sentAt)>Date.parse(latest))latest=row.sentAt;}
 return qualified('reports',body.total,body.checkedAt,latest,'Current read of the verified sent-report library',{scope:'published-report-library',omitted:0,meaning:'Saved reports verified sent by the approved library; not reports newly sent by this page.'});
}
/** Server composition only. The board authenticates/scopes the actor before
 * invoking its callback. Bindings/paths/readers never come from browser settings.
 */
export function createPortableOfficeCardSource({binding=null,sources=null,now=Date.now,admitRoot=verifyBusinessSourceRoot,readCustody=custodyRead,readDocuments=documentRead,readReports=null}={}){
 const scope=binding===null?null:validateBusinessSourceBinding(binding);
 const configured=sources===null?null:validateSources(sources);
 if((scope===null)!==(configured===null))fail('office_card_binding_required');
 return async request=>{
  if(!scope)return {installationId:null,sources:{}};
  if(!object(request)||request.installationId!==scope.installationId)fail('This office source belongs to a different business.',403);
  if(!Array.isArray(request.typeIds)||request.typeIds.length>24||request.typeIds.some(id=>!widgetDefinition(id)))fail('invalid_office_card_request');
  const needInbox=request.typeIds.includes('inbox')&&configured.custody,needDocuments=request.typeIds.includes('documents')&&configured.documents,needReports=request.typeIds.includes('reports')&&configured.reports&&typeof readReports==='function';
  const result={installationId:scope.installationId,sources:{}};if(!needInbox&&!needDocuments&&!needReports)return result;
  const unavailable=state=>({...result,sources:{...needInbox?{inbox:{state}}:{},...needDocuments?{documents:{state}}:{},...needReports?{reports:{state}}:{}}});
  try{if(await admitRoot(scope)!==true)return unavailable('unknown');}catch{return unavailable('error');}
  const time=now();
  if(needInbox){try{result.sources.inbox=projectCustody(await readCustody(scope,configured.custody,time),scope,time);}catch{result.sources.inbox={state:'error'};}}
  if(needDocuments){try{result.sources.documents=projectDocuments(await readDocuments(scope,configured.documents,time),scope,time);}catch{result.sources.documents={state:'error'};}}
  if(needReports){try{result.sources.reports=projectReports(await readReports(scope,configured.reports,time),scope,time);}catch{result.sources.reports={state:'error'};}}
  return result;
 };
}
