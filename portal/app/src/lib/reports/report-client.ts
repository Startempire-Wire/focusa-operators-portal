/** Read-only browser contract. Same origin and signed session select the installation,
 * never the public brand, query string, previous client, or browser-supplied actor. */
export type ReportSummary={id:string;kind:'morning'|'weekly'|'weekend';title:string;reportDate:string;sentAt:string};
export type ReportScope={installationId:string;saveScope:string};
export type ReportLibrary=ReportScope&{reports:ReportSummary[];total:number;omitted:number;coverage:{complete:boolean;scope:string;message:string}};
export type ReportBody=ReportSummary&ReportScope&{text:string;bodySha256:string;historical:true;provenance:{deliveryRechecked:false;bodyIntegrity:string}};
const idPattern=/^[a-f0-9]{32}$/;
const record=(value:unknown):value is Record<string,any>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const summary=(row:ReportSummary):ReportSummary=>({id:row.id,kind:row.kind,title:row.title,reportDate:row.reportDate,sentAt:row.sentAt});
const validSummary=(v:unknown):boolean=>record(v)&&idPattern.test(v.id)&&['morning','weekly','weekend'].includes(v.kind)&&typeof v.title==='string'&&v.title.trim().length>0&&v.title.length<=500&&/^\d{4}-\d{2}-\d{2}$/.test(v.reportDate)&&typeof v.sentAt==='string'&&Number.isFinite(Date.parse(v.sentAt));
const validScope=(v:unknown):boolean=>record(v)&&typeof v.installationId==='string'&&/^[-A-Za-z0-9@._+]{1,120}$/.test(v.installationId)&&typeof v.saveScope==='string'&&/^[a-f0-9]{64}$/.test(v.saveScope);
const invalid=()=>new Error('The saved report could not be verified. Your original email copy is unchanged.');
export function validateReportLibrary(value:unknown):ReportLibrary{
 if(!record(value)||value.schema!=='portal-report-library.v1'||!validScope(value)||!Array.isArray(value.reports)||value.reports.length>90||!value.reports.every(validSummary)||new Set(value.reports.map(row=>row.id)).size!==value.reports.length||!Number.isSafeInteger(value.total)||value.total<value.reports.length||!Number.isSafeInteger(value.omitted)||value.omitted<0||!record(value.coverage)||value.coverage.complete!==false||value.coverage.scope!=='saved-sent-report-register'||typeof value.coverage.message!=='string')throw invalid();
 return {installationId:value.installationId,saveScope:value.saveScope,reports:value.reports.map(summary),total:value.total,omitted:value.omitted,coverage:{complete:false,scope:value.coverage.scope,message:value.coverage.message}};
}
export async function validateReportBody(value:unknown,scope:ReportScope,expected:ReportSummary,cryptoImpl:Crypto=globalThis.crypto):Promise<ReportBody>{
 if(!record(value)||value.schema!=='portal-report-body.v1'||!validScope(value)||value.installationId!==scope.installationId||value.saveScope!==scope.saveScope||!validSummary(value)||!['id','kind','title','reportDate','sentAt'].every(key=>value[key]===expected[key as keyof ReportSummary])||typeof value.text!=='string'||!value.text.trim()||value.text.length>300000||!/^([a-f0-9]{64})$/.test(value.bodySha256)||value.historical!==true||!record(value.provenance)||value.provenance.deliveryRechecked!==false||!['matches-recorded-sha256','original-hash-not-recorded'].includes(value.provenance.bodyIntegrity))throw invalid();
 let digest:ArrayBuffer;try{digest=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(value.text));}catch{throw invalid();}
 const actual=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 if(actual!==value.bodySha256)throw invalid();
 return {...summary(value as ReportSummary),installationId:value.installationId,saveScope:value.saveScope,text:value.text,bodySha256:value.bodySha256,historical:true,provenance:{deliveryRechecked:false,bodyIntegrity:value.provenance.bodyIntegrity}};
}
export function createReportClient(fetchImpl:typeof fetch=globalThis.fetch){
 async function read(path:string,signal?:AbortSignal){
  let response:Response;try{response=await fetchImpl(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000)});}catch{throw new Error('The report connection could not be checked. Your original email copy is unchanged.');}
  if(response.redirected||response.status===401||response.status===403)throw new Error('Sign in to this private office to read its reports.');
  if(response.status===503)throw new Error('The report library is not connected or could not be checked. Your operating partner must check this office’s own connection.');
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw invalid();
  return response.json();
 }
 return Object.freeze({async library(signal?:AbortSignal){return validateReportLibrary(await read('/api/chat/reports',signal));},async body(library:ReportLibrary,id:string,signal?:AbortSignal){
  if(!idPattern.test(id))throw invalid();const summary=library.reports.find(row=>row.id===id);if(!summary)throw new Error('That report is not in this office’s readable report library.');
  return validateReportBody(await read('/api/chat/reports/'+id,signal),library,summary);
 }});
}
