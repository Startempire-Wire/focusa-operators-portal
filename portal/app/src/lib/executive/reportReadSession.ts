import {createBrowserPortalControls} from '../../../../shared/portal-agent-controls.mjs';
export type SavedReport={id:string;kind:string;title:string;reportDate:string;sentAt:string};
export type ReportLibrary={schema:'portal-report-library.v1';installationId:string;saveScope:string;reports:SavedReport[];total:number;omitted:number};
export type ReportBody=SavedReport&{schema:'portal-report-body.v1';installationId:string;saveScope:string;text:string};
export type ReportReadSession=Awaited<ReturnType<typeof createReportReadSession>>;
/** Read lifecycle only. Existing SDK verifies report schema/provenance/body hash;
 * server owns actor admission. Identity and report-resource scope are separate pins. */
export async function createReportReadSession({origin=globalThis.location?.origin,fetchImpl=globalThis.fetch,signal,onRevoke=()=>{}}:{origin?:string;fetchImpl?:typeof fetch;signal?:AbortSignal;onRevoke?:()=>void}={}){
 let active=true,reportScope:string|null=null;
 const ended=()=>Object.assign(Error('The signed-in account changed or could not be verified. Reopen reports; the original email copies are unchanged.'),{code:'report_scope_ended'});
 function revoke(){if(!active)return;active=false;signal?.removeEventListener('abort',revoke);onRevoke();}
 signal?.addEventListener('abort',revoke,{once:true});
 const isActive=()=>active&&!signal?.aborted;
 const assertActive=()=>{if(!isActive())throw ended();};
 async function identity(expected?:string,requestSignal?:AbortSignal){
  assertActive();const combined=AbortSignal.any([AbortSignal.timeout(10000),...signal?[signal]:[],...requestSignal?[requestSignal]:[]]);
  const response=await fetchImpl('/api/chat/widget-board?identity=1',{credentials:'same-origin',redirect:'error',cache:'no-store',signal:combined,headers:expected?{'x-portal-expected-actor-scope':expected}:{}});assertActive();
  if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('json'))throw ended();const value=await response.json();assertActive();
  if(value?.schema!=='business-widget-identity.v1'||typeof value.installationId!=='string'||!/^[-A-Za-z0-9@._+]{1,120}$/.test(value.installationId)||typeof value.actorScope!=='string'||!/^[a-f0-9]{64}$/.test(value.actorScope))throw ended();
  return{installationId:value.installationId as string,actorScope:value.actorScope as string};
 }
 let pinned:{installationId:string;actorScope:string};
 try{pinned=Object.freeze(await identity());}catch(e){revoke();throw e;}
 async function verify(requestSignal?:AbortSignal){try{const value=await identity(pinned.actorScope,requestSignal);if(value.installationId!==pinned.installationId||value.actorScope!==pinned.actorScope)throw ended();}catch(e){if(!requestSignal?.aborted)revoke();throw e;}}
 let controls:ReturnType<typeof createBrowserPortalControls>;try{controls=createBrowserPortalControls({origin,installationId:pinned.installationId,actorScope:pinned.actorScope,fetchImpl,storage:null});}catch(e){revoke();throw e;}
 async function read(command:'reports.list'|'reports.read',input:Record<string,unknown>,requestSignal?:AbortSignal){
  assertActive();await verify(requestSignal);let result;
  const combined=signal&&requestSignal?AbortSignal.any([signal,requestSignal]):signal??requestSignal;
  try{result=await controls.execute(command,input,{signal:combined});}
  catch(e){if(!requestSignal?.aborted){await verify(requestSignal);const err=e as {status?:number;code?:string};if([401,403].includes(err?.status??0)||['control_scope_mismatch','invalid_control_response'].includes(err?.code??''))revoke();}throw e;}
  assertActive();const value=result.result as ReportLibrary|ReportBody;
  const checkScope=()=>{if(value.installationId!==pinned.installationId||reportScope!==null&&value.saveScope!==reportScope){revoke();throw ended();}};checkScope();
  await verify(requestSignal);assertActive();checkScope();reportScope=value.saveScope;return value;
 }
 return{isActive,list:async(requestSignal?:AbortSignal)=>await read('reports.list',{},requestSignal) as ReportLibrary,body:async(id:string,requestSignal?:AbortSignal)=>await read('reports.read',{id},requestSignal) as ReportBody,dispose:revoke};
}
