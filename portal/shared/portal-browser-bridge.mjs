/** Portable page-local facade over an explicitly supplied authenticated SDK.
 * This is not native WebMCP, authentication, a sandbox or a privilege grant.
 * The trusted loader must reinstall/abort when the installation, SDK or route scope changes.
 */
import{validatePortalControlInput}from'./portal-agent-controls.mjs';
import {PORTAL_SETTINGS_MAX_BYTES} from './portal-payload-limits.mjs';
/** @typedef {import('./portal-agent-controls.mjs').PortalControlSpec} Spec */
/** @typedef {import('./portal-agent-controls.mjs').PortalControlResult} Result */
/** @typedef {import('./portal-agent-controls.mjs').PortalControls & {catalog?:()=>readonly Spec[]}} Controls */
/** @typedef {{schema:'portal-operator-bridge.v1',installationId:string,catalog:()=>readonly Spec[],execute:(command:string,input?:Record<string,unknown>,options?:{signal?:AbortSignal})=>Promise<Result>}} Bridge */
/** @typedef {{available:true,bridge:Bridge,dispose:()=>void}|{available:false,reason:string,bridge:null,dispose:()=>void}} Handle */
/** @typedef {{window:any,controls:Controls,installationId:string,technicalScope:boolean,scopeId:string,actorScope:string|null,verifyIdentity:Function|null,writePreconditionVerified:boolean,active:boolean,bridge:Bridge|null,leases:Set<()=>void>,stop:()=>void,lease:(signal?:AbortSignal|null)=>Handle}} RecordState */
/** @type {WeakMap<object,RecordState>} */
const instances=new WeakMap();
const property='portalOperator';
/** @param {unknown} value */
const actorHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
/** @param {unknown} value */
const resourceHash=value=>typeof value==='string'&&/^(?:[a-f0-9]{24}|[a-f0-9]{64})$/.test(value);
/** @param {string} code @param {string} message @param {number} [status] @returns {never} */
const fail=(code,message,status=400)=>{throw Object.assign(Error(message),{code,status});};
/** @param {unknown} value @returns {value is string} */
const token=value=>typeof value==='string'&&/^[-A-Za-z0-9_:@.]{1,120}$/.test(value);
/** @param {unknown} signal @returns {signal is AbortSignal | undefined | null} */
const validSignal=signal=>signal===undefined||signal===null||typeof signal==='object'&&'aborted'in signal&&typeof signal.aborted==='boolean'&&'addEventListener'in signal&&typeof signal.addEventListener==='function'&&'removeEventListener'in signal&&typeof signal.removeEventListener==='function';
/** @param {unknown} value @param {{depth?:number,budget?:{size:number}}} [options] @returns {unknown} */
function data(value,{depth=0,budget={size:0}}={}){
 if(depth>24)fail('portal_bridge_invalid_input','Use a bounded plain-data portal request.');
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='number'){if(!Number.isFinite(value))fail('portal_bridge_invalid_input','Use finite numbers in portal requests.');return value;}
 if(typeof value==='string'){budget.size+=value.length;if(budget.size>PORTAL_SETTINGS_MAX_BYTES)fail('portal_bridge_invalid_input','This portal request is too large.');return value;}
 if(!value||typeof value!=='object'||![Object.prototype,null,Array.prototype].includes(Object.getPrototypeOf(value)))fail('portal_bridge_invalid_input','Use plain data, not executable values or selectors.');
 if(Array.isArray(value)){if(value.length>2048)fail('portal_bridge_invalid_input','This portal list is too large.');return Array.from({length:value.length},(_,index)=>{const descriptor=Object.getOwnPropertyDescriptor(value,String(index));if(!descriptor||!Object.hasOwn(descriptor,'value'))fail('portal_bridge_invalid_input','Use plain complete lists without executable accessors.');return data(descriptor.value,{depth:depth+1,budget});});}
 const entries=Object.entries(Object.getOwnPropertyDescriptors(value));if(entries.length>128)fail('portal_bridge_invalid_input','This portal request has too many fields.');
 /** @type {Record<string,unknown>} */
 const result={};for(const [key,descriptor]of entries){if(!descriptor.enumerable)continue;if(!Object.hasOwn(descriptor,'value'))fail('portal_bridge_invalid_input','Portal data cannot contain executable accessors.');Object.defineProperty(result,key,{value:data(descriptor.value,{depth:depth+1,budget}),enumerable:true,writable:true,configurable:true});}return result;
}
/** @param {unknown} value @returns {void} */
function freeze(value){if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}}
/** @param {Controls} controls @param {boolean} technicalScope @returns {readonly Spec[]} */
function catalogFor(controls,technicalScope){
 if(typeof controls.catalog!=='function')fail('portal_bridge_invalid_catalog','The supplied typed control catalog is not available.');
 const raw=controls.catalog();if(!Array.isArray(raw)||raw.length>128)fail('portal_bridge_invalid_catalog','The supplied typed control catalog is not available.');
 const names=new Set();const result=raw.filter(spec=>technicalScope||spec?.technical!==true&&spec?.resource!=='network').map(spec=>{
  if(!spec||typeof spec.name!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,119}$/.test(spec.name)||names.has(spec.name)||!spec.inputSchema||typeof spec.inputSchema!=='object')fail('portal_bridge_invalid_catalog','Use the existing typed portal control catalog.');
  names.add(spec.name);return /** @type {Spec} */(data(spec));
 });freeze(result);return Object.freeze(result);
}
const ended=()=>fail('portal_bridge_scope_ended','This office view changed. Check the original result before starting another change.',409);

/** No document/modelContext dependency, fetch, credential store, route discovery or timer.
 * scopeId is a trusted lifecycle key, never an execute() parameter or a server role.
 * Repeated matching installs share one facade with independently disposable leases.
 */
/** @param {{window?:object,controls?:Controls,installationId?:string,technicalScope?:boolean,scopeId?:string,actorScope?:string|null,verifyIdentity?:((signal:AbortSignal)=>Promise<{installationId:string,actorScope:string,writeBound?:boolean}>)|null,writePreconditionVerified?:boolean,signal?:AbortSignal}} [options] @returns {Handle} */
export function installPortalBrowserBridge({window,controls,installationId,technicalScope=false,scopeId,actorScope=null,verifyIdentity=null,writePreconditionVerified=false,signal}={}){
 if(!window||!['object','function'].includes(typeof window)||!token(installationId)||typeof scopeId!=='string'||!scopeId.trim()||scopeId.length>200||/[\x00-\x1f]/.test(scopeId)||typeof technicalScope!=='boolean'||!controls||typeof controls.catalog!=='function'||typeof controls.execute!=='function'||!validSignal(signal)||typeof writePreconditionVerified!=='boolean'||actorScope!==null&&!actorHash(actorScope)||verifyIdentity!==null&&(typeof verifyIdentity!=='function'||!actorHash(actorScope)))fail('portal_bridge_invalid_binding','An explicit installation, route scope and authenticated typed control instance are required.');
 /** @param {string} reason @returns {Handle} */
 const unavailable=reason=>Object.freeze({available:false,reason,bridge:null,dispose(){}});
 if(signal?.aborted)return unavailable('bridge-scope-already-ended');
 let current=instances.get(window);
 if(current&&!current.active){instances.delete(window);current=undefined;}
 if(current&&(current.controls!==controls||current.installationId!==installationId||current.technicalScope!==technicalScope||current.scopeId!==scopeId||current.actorScope!==actorScope||current.verifyIdentity!==verifyIdentity||current.writePreconditionVerified!==writePreconditionVerified)){current.stop();current=undefined;}
 if(current){if(Object.getOwnPropertyDescriptor(window,property)?.value!==current.bridge){current.stop();return unavailable('bridge-name-in-use');}return current.lease(signal);}
 if(Object.getOwnPropertyDescriptor(window,property))return unavailable('bridge-name-in-use');
 const catalog=Object.freeze(catalogFor(controls,technicalScope).filter(spec=>writePreconditionVerified||spec.readOnly)),commands=new Set(catalog.map(spec=>spec.name)),controller=new AbortController();
 /** @type {RecordState} */
 const record={window,controls,installationId,technicalScope,scopeId,actorScope,verifyIdentity,writePreconditionVerified,active:true,bridge:null,leases:new Set(),stop(){},lease(){return unavailable('bridge-not-installed');}};
 const isCurrent=()=>record.active&&instances.get(window)===record&&Object.getOwnPropertyDescriptor(window,property)?.value===record.bridge;
 const stop=()=>{
  if(!record.active)return;record.active=false;controller.abort();
  for(const release of [...record.leases])release();
  if(instances.get(window)===record)instances.delete(window);
  const descriptor=Object.getOwnPropertyDescriptor(window,property);if(descriptor?.value===record.bridge&&descriptor.configurable)Reflect.deleteProperty(window,property);
  try{const events=/** @type {{dispatchEvent?:(event:Event)=>void}} */(window);events.dispatchEvent?.(new Event('portal:agent-tools-ended'));}catch{}
 };
 record.stop=stop;
 const resourceScopes=new Map();
 /** @type {Bridge['execute']} */
 const execute=async(command,input={},options={})=>{
  if(!isCurrent())return ended();
  if(typeof command!=='string'||!commands.has(command))fail('portal_bridge_control_unavailable','This typed control is not available in this office scope.',403);
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(key=>key!=='signal')||!validSignal(options.signal))fail('portal_bridge_invalid_options','Only cancellation may accompany a typed portal request.');
  const copied=data(input);if(!copied||typeof copied!=='object'||Array.isArray(copied))fail('portal_bridge_invalid_input','Use the named fields of one typed portal request.');
  const exactInput=/** @type {Record<string,unknown>} */(copied),spec=/** @type {Spec} */(validatePortalControlInput(command,exactInput,{technicalScope})),call=new AbortController(),cancel=()=>call.abort();
  for(const source of [controller.signal,options.signal]){if(!source)continue;if(source.aborted)call.abort();else source.addEventListener('abort',cancel,{once:true});}
  try{
   if(call.signal.aborted)fail('portal_bridge_request_aborted','This portal request was cancelled before forwarding it.',409);
   if(verifyIdentity){let identity;try{identity=await verifyIdentity(call.signal);}catch{stop();return ended();}if(!identity||identity.installationId!==installationId||identity.actorScope!==actorScope){stop();fail('portal_bridge_scope_mismatch','The signed-in actor changed. Reopen this office view.',409);}if(!isCurrent()||call.signal.aborted)return ended();if(!spec.readOnly&&identity.writeBound!==true)fail('portal_bridge_actor_precondition_unavailable','Actor-bound writes could not be verified. Nothing was forwarded.',503);}
   else if(!spec.readOnly)fail('portal_bridge_identity_unverified','The current actor must be checked before a saved change.',503);
   // The existing SDK alone validates the operation, prepares/journals original intent,
   // invokes the already authenticated transport and reconciles the original receipt.
   const result=await controls.execute(command,exactInput,{signal:call.signal});
   const rejected=/** @type {{status?:number}|undefined} */(result?.responseError);if([401,403].includes(rejected?.status??0)){stop();return ended();}
   if(!isCurrent()||call.signal.aborted)return ended();
   for(const scope of [result,result?.result,result?.receipt])if(scope&&typeof scope==='object'){if('installationId'in scope&&scope.installationId!==undefined&&scope.installationId!==installationId){stop();fail('portal_bridge_scope_mismatch','The returned portal records do not match this office.',409);}if('actorScope'in scope&&(!actorHash(scope.actorScope)||actorScope!==null&&scope.actorScope!==actorScope)){stop();fail('portal_bridge_scope_mismatch','The returned actor identity changed.',409);}if('saveScope'in scope){const resource=spec.resource,prior=resourceScopes.get(resource);if(!resourceHash(scope.saveScope)||prior!==undefined&&prior!==scope.saveScope){stop();fail('portal_bridge_scope_mismatch','The returned actor or resource scope changed. Reopen this office view.',409);}resourceScopes.set(resource,scope.saveScope);}}
   return result;
  }catch(error){if([401,403].includes(/** @type {{status?:number}} */(error??{}).status??0)||/** @type {{code?:string}} */(error??{}).code==='control_scope_mismatch')stop();throw error;}finally{controller.signal.removeEventListener('abort',cancel);options.signal?.removeEventListener('abort',cancel);}
 };
 record.bridge=Object.freeze({schema:'portal-operator-bridge.v1',installationId,catalog:()=>{if(!isCurrent())return ended();return catalog;},execute});
 record.lease=leaseSignal=>{
  const bridge=record.bridge;if(!bridge)fail('portal_bridge_scope_ended','The portal bridge is not active.',409);
  let released=false;const release=()=>{if(released)return;released=true;leaseSignal?.removeEventListener('abort',release);record.leases.delete(release);if(record.active&&!record.leases.size)stop();};
  record.leases.add(release);leaseSignal?.addEventListener('abort',release,{once:true});
  return Object.freeze({available:true,bridge,dispose:release});
 };
 try{Object.defineProperty(window,property,{value:record.bridge,enumerable:false,writable:false,configurable:true});}catch{record.active=false;controller.abort();return unavailable('bridge-installation-unavailable');}
 instances.set(window,record);return record.lease(signal);
}
