import{portalActorScope}from'./portal-settings.mjs';
/** Data-free capability on the existing trusted technical surface. Business
 * actor aliases never substitute for the proxy's technical-role admission.
 * The canonical network data endpoint remains /api/chat/technical/network.
 */
export async function readSystemNetwork({network,installationId,actor,surface,method,path}={}){
 const capability='/api/chat/technical/network-capabilities';
 if(['/api/chat/system/capabilities','/api/chat/system/network'].includes(path))return{status:404,body:{error:'Not found'}};
 if(path!==capability)return null;
 if(surface!=='technical')return{status:404,body:{error:'Not found'}};
 if(method!=='GET')return{status:405,body:{error:'This system capability can only be read.'}};
 let canRead=false;try{canRead=network?.canRead?.(actor)===true;}catch{}
 return{status:200,body:{schema:'portal-system-capabilities.v1',...(canRead&&typeof installationId==='string'&&installationId?{installationId,actorScope:portalActorScope({installationId,actor})}:{}),network:{configured:!!network,canRead}}};
}
