/** Account/actor-bound saved report register. No default root, owner or recipient. */
import{readdirSync,readSync,openSync,closeSync,fstatSync,lstatSync,realpathSync,constants}from'node:fs';import{join,isAbsolute}from'node:path';import{createHash}from'node:crypto';
const idPattern=/^[a-f0-9]{32}$/;
function report(root,name,account,now,schemas){
 const path=join(root,name);if(lstatSync(path).isSymbolicLink())throw Error('Report type');const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);let row;
 try{const stat=fstatSync(fd);if(!stat.isFile()||stat.size>500000)throw Error('Report type');const bytes=Buffer.alloc(500001);let n=0;while(n<bytes.length){const size=readSync(fd,bytes,n,bytes.length-n,null);if(!size)break;n+=size;}if(n>500000)throw Error('Report bound');row=JSON.parse(bytes.subarray(0,n).toString('utf8'));}finally{closeSync(fd);}
 if(!row||!schemas.includes(row.schema)||!idPattern.test(row.id)||row.id+'.json'!==name||!['morning','weekly','weekend'].includes(row.kind)||!/^\d{4}-\d{2}-\d{2}$/.test(row.reportDate??'')||typeof row.title!=='string'||row.title.length>500||row.sourceState!=='sent_verified'||row.recipient!==account||typeof row.text!=='string'||!row.text.trim()||row.text.length>300000||typeof row.sentAt!=='string'||!Number.isFinite(Date.parse(row.sentAt))||Date.parse(row.sentAt)>now+60000)throw Error('Report scope');
 const bodySha256=createHash('sha256').update(row.text).digest('hex');if(row.bodySha256!==undefined&&(!/^[a-f0-9]{64}$/.test(row.bodySha256)||row.bodySha256!==bodySha256))throw Error('Report body integrity');
 return{row,bodySha256,provenance:{basis:'saved-sent-report-register',sourceState:'sent_verified',bodyIntegrity:row.bodySha256===undefined?'original-hash-not-recorded':'matches-recorded-sha256',deliveryRechecked:false}};
}
/** Metadata and plain-text body are from the same admitted archive. A saved
 * sent marker is historical producer evidence, not a new provider verification. */
export function readPublishedReports({root,account,actor,allowedActors,id=null,method='GET',now=Date.now,schemas=['simplylucy.business-report.v1','portable.business-report.v1']}={}){
 if(!isAbsolute(root??'')||typeof account!=='string'||!account||!Array.isArray(allowedActors)||!allowedActors.includes(actor))return{status:403,body:{error:'These reports are private.'}};
 if(method!=='GET')return{status:405,body:{error:'Reports can only be read here.'}};if(id!==null&&!idPattern.test(id))return{status:404,body:{error:'That report is not available.'}};
 try{if(realpathSync(root)!==root||lstatSync(root).isSymbolicLink()||!lstatSync(root).isDirectory())throw Error('Unassigned report root');const time=now();
  if(id){const{row:r,bodySha256,provenance}=report(root,id+'.json',account,time,schemas);return{status:200,body:{id:r.id,kind:r.kind,title:r.title,reportDate:r.reportDate,sentAt:r.sentAt,text:r.text,bodySha256,provenance,source:'Verified sent email',historical:true}};}
  const names=readdirSync(root).filter(n=>/^[a-f0-9]{32}\.json$/.test(n));if(names.length>2000)throw Error('Report bound');let omitted=0;const reports=[];
  for(const name of names){try{const{row:r}=report(root,name,account,time,schemas);reports.push({id:r.id,kind:r.kind,title:r.title,reportDate:r.reportDate,sentAt:r.sentAt});}catch{omitted++;}}
  reports.sort((a,b)=>b.sentAt.localeCompare(a.sentAt)||a.id.localeCompare(b.id));return{status:200,body:{total:reports.length,omitted,reports:reports.slice(0,90),checkedAt:new Date(time).toISOString(),historical:true}};
 }catch{return{status:id?404:503,body:{error:id?'That report is not available.':'The report library could not be checked. Your email copies are unchanged.'}};}
}
/** Preserve the existing metadata-only card contract; never return title/body. */
export function readPublishedReportCards(options={}){
 const result=readPublishedReports({...options,id:null});if(result.status!==200)return{status:result.status,body:{}};const b=result.body;return{status:200,body:{total:b.total,omitted:b.omitted,reports:b.reports.map(({sentAt})=>({sentAt})),checkedAt:b.checkedAt}};
}
