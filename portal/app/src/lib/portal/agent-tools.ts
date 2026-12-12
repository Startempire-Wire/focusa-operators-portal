/** Authenticated typed browser controls; native WebMCP is an optional additional facade. */
export async function startPortalAgentTools({technicalScope=false,signal}:{technicalScope?:boolean;signal:AbortSignal}){
 const unavailable=(reason:string)=>({available:false,reason,bridgeAvailable:false,webmcpAvailable:false,registered:[] as string[],dispose(){}});
 if(!window.isSecureContext)return unavailable('secure-context-required');
 let stopBridge:(()=>void)|undefined,stopWebMCP:(()=>void)|undefined;
 const dispose=()=>{stopWebMCP?.();stopBridge?.();};
 try{
  const response=await fetch(technicalScope?'/api/core/health':'/api/chat/widget-board',{credentials:'same-origin',cache:'no-store',signal});
  if(!response.ok||!response.headers.get('content-type')?.includes('json'))return unavailable('authorized-office-unavailable');
  const snapshot=await response.json();if(typeof snapshot.installationId!=='string'||!snapshot.installationId||(technicalScope?snapshot.capabilities?.network?.canRead!==true:snapshot.schema!=='business-widget-board.v1'))return unavailable('office-scope-unverified');
  if(signal.aborted)return unavailable('registration-cancelled');
  const [{createBrowserPortalControls},{registerPortalWebMCP},{installPortalBrowserBridge}]=await Promise.all([import('../../../../shared/portal-agent-controls.mjs'),import('../../../../shared/portal-webmcp.mjs'),import('../../../../shared/portal-browser-bridge.mjs')]);
  if(!/^[a-f0-9]{64}$/.test(snapshot.actorScope??''))return unavailable('actor-identity-unverified');
  const identityPath='/api/core/health';
  const verifyIdentity=async(checkSignal:AbortSignal)=>{
   const wrong=(snapshot.actorScope[0]==='0'?'1':'0')+snapshot.actorScope.slice(1),options={credentials:'same-origin' as const,cache:'no-store' as const,redirect:'error' as const,signal:AbortSignal.any([checkSignal,AbortSignal.timeout(10000)])};
   const probe=await fetch(identityPath,{...options,headers:{'x-portal-expected-actor-scope':wrong}});let rejection;try{rejection=await probe.json();}catch{rejection=null;}
   const checked=await fetch(identityPath,{...options,headers:{'x-portal-expected-actor-scope':snapshot.actorScope}});if(!checked.ok||!checked.headers.get('content-type')?.includes('json'))throw Error('Actor identity unavailable');const value=await checked.json();if(value.status!=='core-ready')throw Error('Actor identity unverified');return{installationId:value.installationId,actorScope:value.actorScope,writeBound:probe.status===409&&rejection?.code==='actor_scope_mismatch'};
  };
  const proof=await verifyIdentity(signal);if(proof.installationId!==snapshot.installationId||proof.actorScope!==snapshot.actorScope)return unavailable('actor-identity-changed');
  if(signal.aborted)return unavailable('registration-cancelled');
  const controls=createBrowserPortalControls({origin:location.origin,installationId:snapshot.installationId,actorScope:snapshot.actorScope,technicalScope,fetchImpl:window.fetch.bind(window),storage:window.sessionStorage});
  const bridge=installPortalBrowserBridge({window,controls,installationId:snapshot.installationId,technicalScope,scopeId:technicalScope?'technical':'office',actorScope:snapshot.actorScope,verifyIdentity,writePreconditionVerified:proof.writeBound,signal});stopBridge=bridge.dispose;
  const webmcp=await registerPortalWebMCP({document,controls:bridge.available?bridge.bridge:undefined,technicalScope,signal,secureContext:true});stopWebMCP=webmcp.dispose;
  if(signal.aborted){dispose();return unavailable('registration-cancelled');}
  window.dispatchEvent(new Event('portal:agent-tools-ready'));
  return {available:bridge.available||webmcp.available,bridgeAvailable:bridge.available,webmcpAvailable:webmcp.available,registered:webmcp.registered,dispose};
 }catch{dispose();return unavailable('browser-tools-unavailable');}
}

/** A browser catalog filter, never a server permission grant. */
export function portalTechnicalScope(pathname:string,canReadTechnical:boolean):boolean {
 return canReadTechnical===true&&['/team','/team/','/team/history','/team/history/','/team/reference','/team/reference/','/team/computers','/team/computers/','/system','/system/'].includes(pathname);
}
