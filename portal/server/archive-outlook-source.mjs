/** Read-only archive assessment. Reuses an actor/installation-scoped report owner.
 * No ambient file access, model invocation, prediction issuance or retroactive claim.
 */
import {createHash} from 'node:crypto';
const id=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function createArchiveOutlookSource({installationId,readReports=null,now=Date.now,limit=3}={}){
 if(typeof installationId!=='string'||!installationId||readReports!==null&&typeof readReports!=='function'||!Number.isInteger(limit)||limit<1||limit>5)throw Error('Explicit bounded archive source required');
 return async({actor,requestedInstallation})=>{
  if(requestedInstallation!==installationId)throw Error('Archive installation mismatch');
  const time=now(),base={schema:'portal-archive-outlook.v1',installationId,assessedAt:new Date(time).toISOString(),kind:'archive-assessment-not-issued-prediction',complete:false,reports:[]};
  if(!readReports)return{...base,status:'not-connected',message:'The approved report archive is not connected to this outlook.'};
  try{
   const index=await readReports({actor,id:null,method:'GET'});
   if(index?.status!==200||index.body?.installationId!==installationId||!Array.isArray(index.body.reports)||index.body.reports.length>90)throw Error('Archive read not verified');
   const candidates=index.body.reports.filter(r=>id(r.id)&&date(r.sentAt)&&Date.parse(r.sentAt)<=time).sort((a,b)=>Date.parse(b.sentAt)-Date.parse(a.sentAt)||a.id.localeCompare(b.id)).filter((r,i,all)=>all.findIndex(other=>other.id===r.id)===i).slice(0,limit);
   const reports=[];let omitted=0;
   for(const meta of candidates){
    // A single unreadable original does not invalidate other independently
    // authorized, hash-verified originals. Never reuse the index's body text.
    let response;try{response=await readReports({actor,id:meta.id,method:'GET'});}catch{omitted++;continue;}
    const r=response?.body;
    if(response?.status!==200||r?.installationId!==installationId||r.id!==meta.id||r.sentAt!==meta.sentAt||!/^\d{4}-\d{2}-\d{2}$/.test(r.reportDate??'')||typeof r.title!=='string'||r.title.length>500||typeof r.text!=='string'||r.text.length>300000||createHash('sha256').update(r.text).digest('hex')!==r.bodySha256){omitted++;continue;}
    // Preserve the original opening assessment verbatim, not an extracted payment
    // instruction or a guessed current obligation. Newer originals stay separate.
    const paragraphs=r.text.replace(/\r\n/g,'\n').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
    const opening=paragraphs.find((s,i)=>i>0&&s.length>80&&!/^Coverage:|^Source:|^\d+[.)]|^[•*-] /i.test(s))??paragraphs[0]??'';
    reports.push({id:r.id,title:r.title,reportDate:r.reportDate,sentAt:r.sentAt,bodySha256:r.bodySha256,openingAssessment:opening.slice(0,1800),truncated:opening.length>1800,historical:true,role:reports.length?'earlier-context':'latest-readable-assessment',sourceState:r.provenance?.sourceState??'unknown',deliveryRechecked:r.provenance?.deliveryRechecked===true});
   }
   if(!reports.length)return{...base,status:candidates.length?'unavailable':'empty',omitted,message:candidates.length?'The archived report bodies could not be verified. No assessment has been assumed.':'No readable reports were returned by the approved archive.'};
   const latest=reports[0];
   return{...base,status:'connected',sourceCutoff:latest.sentAt,ageMs:time-Date.parse(latest.sentAt),omitted,reports,message:'A dated starting point from saved business reports, not a fresh verification of their claims.',assessment:{observation:'The latest readable report supplies the starting assessment below. Earlier reports remain context, not additional current obligations.',conditionalImplication:'If matters in that assessment remain open after a fresh source check, they belong in the next planning review. Later receipts may change or close them.',nextCheck:'Compare the latest report with subsequent replies and completion receipts before carrying any matter forward.',uncertainty:'The archive alone cannot establish current balances, filing status, deadlines or completed actions. No probability or native prediction has been invented.'}};
  }catch{return{...base,status:'unavailable',message:'The approved report archive could not be checked for this account. No assessment has been assumed.'};}
 };
}
