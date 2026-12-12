import{randomUUID}from'node:crypto';
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_.:@/]{1,200}$/.test(v);
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const failure=(code,message)=>Object.assign(Error(message),{code});
const good=v=>v&&v.ok===true&&v.canonical===true&&v.degraded!==true;
/** Fixed native owner; credentials/scopes are supplied only by the installation. */
export class FocusaNativeTransport {
 #origin;
 #headers;
 #fetch;
 constructor({origin='http://127.0.0.1:8787',headers=()=>({}),fetchImpl=fetch}={}){
  const u=new URL(origin);if(u.origin!==origin||u.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(u.hostname)||typeof headers!=='function'||typeof fetchImpl!=='function')throw Error('Native Focusa must use its assigned loopback service.');
  this.#origin=origin;this.#headers=headers;this.#fetch=fetchImpl;
 }
 async request({method='GET',path,body,scope=null,signal}){
  if(!/^\/v1\/(?:silent-sessions(?:\/[a-f0-9-]{36}(?:\/(?:start|steer|cancel|status|events|output|receipts|approvals(?:\/preview)?))?)?|silent-sessions\/preflight|agent\/card|agent\/tool-bundles|agent\/schemas\/focusa\.[a-z0-9_.]+|project\/identity|context\/(?:sources(?:\/commit)?|retrieve)|roles\/profiles(?:\/(?:draft|review))?)(?:\?|$)/.test(path)&&path!=='/mcp')throw Error('This is not an admitted native workforce route.');
  const h={...this.#headers(),...(scope?{'x-scope-project-root':scope.project_root,'x-scope-continuity-id':scope.continuity_id,...scope.working_subpath_id?{'x-scope-working-subpath-id':scope.working_subpath_id}:{}}:{}),...body?{'content-type':'application/json'}:{}};
  const response=await this.#fetch(this.#origin+path,{method,headers:h,redirect:'error',cache:'no-store',signal:signal??AbortSignal.timeout(15000),...body?{body:JSON.stringify(body)}:{}});
  let result;try{result=await response.json();}catch{throw failure('native_response_unknown','The native owner did not return a verifiable response.');}
  return{httpStatus:response.status,body:result};
 }
}
export function createFocusaNativeTransport(binding={}){const transport=new FocusaNativeTransport(binding);return transport.request.bind(transport);}

/** Resolve a software-emitted native bundle, never a handwritten imitation. */
export async function readFocusaNativeBundle(transport,family,scope=null){
 if(!token(family))throw Error('Use an exact native capability family.');
 const r=await transport({method:'POST',path:'/mcp',scope,body:{jsonrpc:'2.0',id:randomUUID(),method:'tools/call',params:{name:'focusa.tool.bundle',arguments:{family,include_schemas:true,limit:50}}}});
 const result=r.body?.result;if(r.httpStatus!==200||result?._meta?.http_status!==200||result.isError)throw failure('native_bundle_unavailable','The native tool bundle could not be resolved.');
 const parts=result.content?.filter(p=>p.type==='text').map(p=>p.text)??[];if(parts.length!==1)throw Error('Native bundle response is ambiguous.');const bundle=JSON.parse(parts[0]);
 if(bundle.schema!=='focusa.agent_tool_bundle.v1'||bundle.family!==family||bundle.schema_loading!=='cold_loaded'||typeof bundle.registry_digest!=='string'||!Array.isArray(bundle.tools)||bundle.tools.some(t=>!t.input_schema||!t.tool_names?.mcp||!t.descriptor_digest))throw Error('The native bundle has no complete source schemas.');
 return bundle;
}
/** SDK tools call the owning native MCP bridge; scope cannot be changed by worker text. */
export function nativeBundleSdkTools({transport,bundles,scope,allowedCapabilities,scopeNeutralCapabilities=[]}){
 if(!scope?.project_root||!scope?.continuity_id||!Array.isArray(allowedCapabilities)||!allowedCapabilities.length)throw Error('Actual worker scope and an admitted capability selection are required.');
 const descriptors=[...new Map(bundles.flatMap(b=>b.tools).filter(d=>allowedCapabilities.includes(d.capability_id)).map(d=>[d.capability_id,d])).values()];
 if(descriptors.length!==allowedCapabilities.length)throw Error('Every admitted capability must be resolved by the native software.');
 const axes={projectroot:'project_root',continuityid:'continuity_id',workingsubpathid:'working_subpath_id',attachmentid:'attachment_id'};
 const axis=k=>axes[k.replace(/[^a-z]/ig,'').toLowerCase()];
 function inspect(value,allowUnknown=false){if(!value||typeof value!=='object')return;for(const[k,v]of Object.entries(value)){const a=axis(k);if(a&&v!==undefined&&v!==null&&!(allowUnknown&&v==='')&&(scope[a]===undefined||v!==scope[a]))throw Error('This tool call is outside the assigned native scope.');inspect(v,allowUnknown);}}
 function paths(schema,path=[]){const out=[];for(const[k,v]of Object.entries(schema?.properties??{})){const a=axis(k);if(a)out.push({axis:a,path:[...path,k]});out.push(...paths(v,[...path,k]));}return out;}
 function put(value,path,item){let at=value;for(const k of path.slice(0,-1)){if(at[k]===undefined)at[k]={};if(!at[k]||typeof at[k]!=='object'||Array.isArray(at[k]))throw Error('The native scope container is invalid.');at=at[k];}at[path.at(-1)]=item;}
 function decoded(result){const text=result.content?.filter(p=>p.type==='text')??[];if(text.length!==1)throw Error('Native tool response cannot be verified.');let value;try{value=JSON.parse(text[0].text);}catch{throw Error('Native tool did not return its typed result.');}if(value?.ok===false||value?.canonical===false||value?.degraded===true||['not_found','blocked','denied','rejected','unsupported','validation_rejected','failed'].includes(value?.status)||value?.failure_class)throw failure('native_tool_rejected','The native owner rejected or could not verify this operation.');return value;}
 return descriptors.map(d=>{
  const bindings=paths(d.input_schema),neutral=scopeNeutralCapabilities.includes(d.capability_id);
  // Current native MCP bridge forwards Authorization only, not scope headers.
  // Therefore scope-bearing calls must bind through software-declared argument paths.
  if(!neutral&&(!bindings.some(b=>b.axis==='project_root')||!bindings.some(b=>b.axis==='continuity_id')))throw Error('This native MCP operation cannot carry the exact assigned scope.');
  return{name:d.tool_names.pi,label:d.title,description:d.description,parameters:d.input_schema,execute:async(_callId,args,signal)=>{
   if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Use the native tool input schema.');inspect(args);const bound=structuredClone(args);for(const b of bindings){if(scope[b.axis]===undefined)continue;put(bound,b.path,scope[b.axis]);}
   const r=await transport({method:'POST',path:'/mcp',scope,signal,body:{jsonrpc:'2.0',id:randomUUID(),method:'tools/call',params:{name:d.tool_names.mcp,arguments:bound}}});
   const result=r.body?.result;if(r.httpStatus!==200||!result||result.isError||result._meta?.http_status<200||result._meta?.http_status>=300)throw failure('native_tool_failed','The owning native tool did not complete.');
   const value=decoded(result);if(!neutral){inspect(value,true);const serialized=JSON.stringify(value);if(!serialized.includes(scope.project_root)||!serialized.includes(scope.continuity_id))throw failure('native_scope_unverified','The native response did not confirm its assigned scope.');}
   return result;
  }};
 });
}
export function nativeRunnerExecutionProof(value,n){const p=value?.process,i=p?.identity;return value?.ok===true&&value.session_id===n.sessionId&&value.run_id===n.runId&&i?.session_id===n.sessionId&&i?.run_id===n.runId&&Number.isSafeInteger(i.pid)&&i.pid>0&&typeof i.manifest_digest==='string'&&i.manifest_digest.length>0&&Number.isFinite(Date.parse(i.started_at))&&['running','paused','exited'].includes(p.state);}

const target=v=>v&&uuid(v.sessionId)&&uuid(v.runId)&&Number.isSafeInteger(v.generation)&&v.generation>0;
/** Existing original-intent owner supplies journal read/write and admitted native bindings.
 * This adapter creates no role, permission, task database or fallback on uncertainty. */
export class NativeWorkforceAdapter {
 #binding;
 constructor({transport,resolveBinding,readAttempt,writeAttempt,now=Date.now}={}){
 if(![transport,resolveBinding,readAttempt,writeAttempt].every(v=>typeof v==='function'))throw Error('Native assignment owners are required.');
 this.#binding=Object.freeze({transport,resolveBinding,readAttempt,writeAttempt,now});
 for(const method of ['preflight','start','read','control'])this[method]=this[method].bind(this);
 }
 async #owner(actor,intent){const {resolveBinding}=this.#binding;const b=await resolveBinding({actor,intent});if(!b||b.authorized!==true||!b.scope?.project_root||!b.scope?.continuity_id||!b.config||!Array.isArray(b.bundles)||!Array.isArray(b.allowedCapabilities))throw failure('native_binding_missing','The native worker assignment has not been bound by its owning software.');return b;}
 async #record(intent,value){const {writeAttempt}=this.#binding;await writeAttempt(intent,value);return value;}
  async preflight({actor,intent}){const {transport}=this.#binding;const b=await this.#owner(actor,intent),r=await transport({method:'POST',path:'/v1/silent-sessions/preflight',scope:b.scope,body:{config:b.config,layers:b.layers??[]}});return{route:'focusa-silent',state:good(r.body)?'prepared':'not-started',confirmedNotStarted:true,native:r.body,toolBundles:b.bundles.map(v=>({family:v.family,registryDigest:v.registry_digest,tools:v.tools.filter(t=>b.allowedCapabilities.includes(t.capability_id)).map(t=>({id:t.capability_id,digest:t.descriptor_digest}))}))};}
  async start({actor,intent}){
   const {transport,readAttempt,now}=this.#binding;
   const b=await this.#owner(actor,intent),old=await readAttempt(intent);if(old)return{...old,reconciliationRequired:true};
   const pre=await transport({method:'POST',path:'/v1/silent-sessions/preflight',scope:b.scope,body:{config:b.config,layers:b.layers??[]}});
   if(!good(pre.body))return this.#record(intent,{route:'focusa-silent',state:'not-started',confirmedNotStarted:true,fallbackAllowed:false,native:pre.body});
   await this.#record(intent,{route:'focusa-silent',state:'create-unconfirmed',confirmedNotStarted:false,fallbackAllowed:false,originalRequestId:intent.requestId});
   let created;try{created=await transport({method:'POST',path:'/v1/silent-sessions',scope:b.scope,body:{config:b.config,layers:b.layers??[],idempotency_key:intent.requestId}});}catch{return{route:'focusa-silent',state:'uncertain',fallbackAllowed:false,reconciliationRequired:true};}
   if(!good(created.body))return this.#record(intent,{route:'focusa-silent',state:'not-started',confirmedNotStarted:!(created.body?.side_effects??[]).some(e=>['silent_session_projection','initial_run','runner_start_request'].includes(e.effect)),fallbackAllowed:false,native:created.body});
   const data=created.body.data,n={sessionId:data?.session?.id,runId:data?.run?.id??data?.run_id,generation:data?.run?.generation??data?.run_generation};if(!target(n))return this.#record(intent,{route:'focusa-silent',state:'uncertain',fallbackAllowed:false,native:created.body});
   let current=await this.#record(intent,{route:'focusa-silent',state:'created',confirmedNotStarted:true,fallbackAllowed:false,native:n,createReceipt:created.body});
   const request={approval_id:randomUUID(),run_id:n.runId,generation:n.generation,action:'start',risk_class:'read_only_verifier',expires_at:new Date(now()+Math.min(3600000,b.approvalLifetimeMs??3600000)).toISOString(),requested_side_effects:['runner_start_request']};
   const preview=await transport({method:'POST',path:`/v1/silent-sessions/${n.sessionId}/approvals/preview`,scope:b.scope,body:request});
   if(!good(preview.body)||!preview.body.data?.create_request)return this.#record(intent,{...current,state:'approval-denied',approvalReceipt:preview.body});
   const approval=await transport({method:'POST',path:`/v1/silent-sessions/${n.sessionId}/approvals`,scope:b.scope,body:preview.body.data.create_request});if(!good(approval.body))return this.#record(intent,{...current,state:'approval-denied',approvalReceipt:approval.body});
   current=await this.#record(intent,{...current,state:'start-unconfirmed',confirmedNotStarted:false,approvalId:request.approval_id,approvalReceipt:approval.body});
   let started;try{started=await transport({method:'POST',path:`/v1/silent-sessions/${n.sessionId}/start`,scope:b.scope,body:{run_id:n.runId,generation:n.generation,approval_id:request.approval_id,idempotency_key:intent.requestId+'-start'}});}catch{return{...current,state:'uncertain',reconciliationRequired:true};}
   return this.#record(intent,{...current,state:good(started.body)?'start-requested':'start-denied',startReceipt:started.body,fallbackAllowed:false});
  }
  async read({actor,intent}){const {transport,readAttempt}=this.#binding;const b=await this.#owner(actor,intent),attempt=await readAttempt(intent);if(!target(attempt?.native))return attempt??null;const n=attempt.native,q=new URLSearchParams({run_id:n.runId,generation:String(n.generation),follow:'false',limit:'100'});const [status,events,output,receipts]=await Promise.all(['/status','/events','/output','/receipts'].map(suffix=>transport({path:`/v1/silent-sessions/${n.sessionId}${suffix}?${q}`,scope:b.scope})));const runner=typeof b.readRunnerProjection==='function'?await b.readRunnerProjection(n):null;return{...attempt,status:status.body,events:events.body,output:output.body,receipts:receipts.body,runnerProjection:runner,executionVerified:runner?nativeRunnerExecutionProof(runner,n):null,processState:runner?.process?.state??'unknown'};}
  async control({actor,intent,controlRequestId,text,operation,approvalId}){const {transport,readAttempt}=this.#binding;const b=await this.#owner(actor,intent),attempt=await readAttempt(intent);if(!target(attempt?.native)||!token(controlRequestId)||!['steer','cancel'].includes(operation))throw Error('Use the exact original native worker and control reference.');const n=attempt.native;if(operation==='steer'&&(!uuid(approvalId)||typeof text!=='string'||!text.trim()||text.length>3000))throw Error('Native steering requires its exact approved delivery target.');return transport({method:'POST',path:`/v1/silent-sessions/${n.sessionId}/${operation}`,scope:b.scope,body:{run_id:n.runId,generation:n.generation,idempotency_key:controlRequestId,...approvalId?{approval_id:approvalId}:{},...operation==='steer'?{instruction:text}:{}}});}
}
export function createNativeWorkforceAdapter(binding={}){return new NativeWorkforceAdapter(binding);}
