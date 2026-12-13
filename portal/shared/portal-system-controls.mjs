/** Narrow page adapter over the existing protected canonical network.read SDK.
 * Catalog narrowing is presentation, not authority. The authenticated server
 * always applies its configured administrator and assigned-device checks.
 */
import{createBrowserPortalControls}from'./portal-agent-controls.mjs';
export function createSystemNetworkControls({origin,installationId,actorScope=null,fetchImpl=globalThis.fetch}={}){
 const endpoint=new URL('/api/chat/technical/network',origin).href;
 const controls=createBrowserPortalControls({origin,installationId,actorScope,technicalScope:true,storage:null,fetchImpl:(url,options)=>{
  if(url!==endpoint)throw Error('Only the assigned system read is available here.');
  return fetchImpl(url,options);
 }});
 return{catalog:()=>controls.catalog().filter(spec=>spec.name==='network.read'),execute(command,input={},options={}){
  if(command!=='network.read')throw Object.assign(Error('This system view only reads assigned network records.'),{status:403,code:'control_not_allowed'});
  return controls.execute(command,input,options);
 }};
}
