/** Optional Nov24 2026 draft WebMCP facade. The typed API/CLI do not depend on it. */
import {portalControlCatalog} from './portal-agent-controls.mjs';
export async function registerPortalWebMCP({document=globalThis.document,controls,technicalScope=false,signal,secureContext=globalThis.isSecureContext}={}){
 const empty=reason=>({available:false,reason,registered:[],dispose(){}});
 if(!controls||typeof controls.execute!=='function')return empty('typed-controls-unavailable');
 if(secureContext!==true)return empty('secure-context-required');
 let context;try{context=document?.modelContext;}catch{return empty('webmcp-unavailable');}
 if(!context||typeof context.registerTool!=='function')return empty('webmcp-unavailable');
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal?.aborted)return empty('registration-cancelled');signal?.addEventListener('abort',abort,{once:true});
 const registered=[];
 try{
  const allowed=typeof controls.catalog==='function'?new Set(controls.catalog().map(spec=>spec.name)):null;
  for(const spec of portalControlCatalog({technicalScope}).filter(spec=>!allowed||allowed.has(spec.name))){
   await context.registerTool({name:'portal.'+spec.name,title:spec.title,description:spec.description,inputSchema:spec.inputSchema,
    outputSchema:{type:'object',properties:{state:{type:'string'}},required:['state'],additionalProperties:true},
    execute:(input,options)=>controls.execute(spec.name,input,{signal:options?.signal}),
    annotations:{readOnlyHint:spec.readOnly,untrustedContentHint:true,consequentialHint:!spec.readOnly}},
    {signal:controller.signal});
   registered.push('portal.'+spec.name);
  }
 }catch{controller.abort();signal?.removeEventListener('abort',abort);return empty('registration-unavailable');}
 return {available:true,registered,dispose(){controller.abort();signal?.removeEventListener('abort',abort);}};
}
