/** Native-only strict private binding + hard-deadline fixed-registry probe execution. */
import{execFile}from'node:child_process';import{promisify}from'node:util';import{fileURLToPath}from'node:url';import{resolve,isAbsolute}from'node:path';import{lstatSync,realpathSync,openSync,closeSync,readSync,fstatSync,constants}from'node:fs';import{createHash}from'node:crypto';
import{createCalendarRecoveryFunction}from'./calendar-recovery-probe.mjs';
import{createNativePortalRecoveryOptions,createNativeRetainedOperator,createNativeRecoveryGateway}from'./native-portal-recovery.mjs';
const executeFile=promisify(execFile),probeModule=fileURLToPath(new URL('./native-recovery-probe.mjs',import.meta.url)),functions=new Set(['native-routine-source','historical-document-receipt','calendar-source-status']);
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9._:@+]{1,120}$/.test(v),keys=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===expected.split(',').sort().join(','),fail=message=>{throw Error(message);};
const canonical=v=>JSON.stringify(v,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]])):item);
const digest=v=>createHash('sha256').update(canonical(v)).digest('hex');
function privateJson(path,max){
 if(typeof path!=='string'||path.length>4096||!isAbsolute(path)||resolve(path)!==path||realpathSync(path)!==path)fail('Canonical protected recovery binding required');const before=lstatSync(path);if(!before.isFile()||before.isSymbolicLink()||(before.mode&0o777)!==0o600||before.uid!==process.getuid()||before.size>max)fail('Recovery binding must remain owner-only, regular and bounded');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{const st=fstatSync(fd);if(st.ino!==before.ino||st.dev!==before.dev||st.size!==before.size||(st.mode&0o777)!==0o600||st.uid!==process.getuid())fail('Protected recovery binding changed during read');const data=Buffer.alloc(st.size);let n=0;while(n<data.length){const size=readSync(fd,data,n,data.length-n,null);if(!size)break;n+=size;}const end=fstatSync(fd);if(n!==data.length||end.size!==st.size||end.mtimeMs!==st.mtimeMs)fail('Protected recovery binding changed during read');return JSON.parse(data.toString('utf8'));}finally{closeSync(fd);}
}
export function loadNativeRecoveryBinding(bindingPath){
 const binding=privateJson(bindingPath,16000);if(!(keys(binding,'schema,installationId,portalConfigPath,historicalReceipt,retainedSession')||keys(binding,'schema,installationId,portalConfigPath,historicalReceipt,retainedSession,calendarStatus'))||binding.schema!==1||!token(binding.installationId)||!keys(binding.historicalReceipt,'sourceId,optionId,receiptId,reconciliationPath')||!keys(binding.retainedSession,'assignedActor,agentId,sessionKey,expectedSessionId'))fail('Use the exact protected native recovery binding shape');
 const h=binding.historicalReceipt,r=binding.retainedSession;if(!token(h.sourceId)||!token(h.optionId)||typeof h.receiptId!=='string'||!/^[a-f0-9]{12,32}$/.test(h.receiptId)||!isAbsolute(h.reconciliationPath??'')||resolve(h.reconciliationPath)!==h.reconciliationPath||![r.assignedActor,r.agentId,r.expectedSessionId].every(token)||r.sessionKey!==`agent:${r.agentId}:portal-connections:${binding.installationId}`)fail('Native recovery references must match their existing installation');
 const portalConfig=privateJson(binding.portalConfigPath,524288),routine=portalConfig.routineCatalog,document=portalConfig.officeCardSources?.find(s=>s.sourceId===h.sourceId),connections=portalConfig.connections;
 const approved=(sourceId,optionId,typeId)=>connections?.approvedSources?.some(s=>s.id===sourceId&&s.cardTypes.includes(typeId)&&s.options.some(o=>o.id===optionId))&&connections.agentBindings?.[sourceId]?.actor===r.assignedActor&&connections.agentBindings[sourceId].cardTypes.includes(typeId)&&connections.agentBindings[sourceId].optionIds.includes(optionId);
 if(portalConfig.installationId!==binding.installationId||portalConfig.connectionOperator?.agentId!==r.agentId||!routine?.nativeStore||!Array.isArray(routine.definitions)||!routine.definitions.length||!approved(routine.sourceId,routine.optionId??'primary','routines')||!approved(h.sourceId,h.optionId,'documents')||document?.binding?.installationId!==binding.installationId||!document.sources?.documents)fail('Recovery requires the original explicitly assigned native roles and source options');
 const c=binding.calendarStatus;if(Object.hasOwn(binding,'calendarStatus')&&(!keys(c,'sourceId,optionId,cachePath,cacheBinding')||!token(c.sourceId)||!token(c.optionId)||!isAbsolute(c.cachePath??'')||resolve(c.cachePath)!==c.cachePath||!/^[a-f0-9]{64}$/.test(c.cacheBinding??'')))fail('Exact protected calendar saved-status binding required');
 const configurationDigest=digest(portalConfig);return{binding:structuredClone(binding),portalConfig,configurationDigest,bindingDigest:digest({binding,configurationDigest})};
}
const scopeKeys='installationId,functionId,sourceId,optionId,assignedActor,requestId';
export function nativeRecoveryProbeRequest(request){if(!keys(request,scopeKeys)||!Object.values(request).every(token)||!functions.has(request.functionId))fail('Use one fixed registered read-only recovery function and original scope');return structuredClone(request);}
/** Pure host seam for tests; production execute is execFile, never a shell or injected code path. */
export function createNativeRecoveryProbeExecutor({bindingPath,bindingDigest,installationId,assignedActor,execute=executeFile,now=Date.now}={}){
 if(!isAbsolute(bindingPath??'')||resolve(bindingPath)!==bindingPath||!/^[a-f0-9]{64}$/.test(bindingDigest??'')||!token(installationId)||!token(assignedActor)||typeof execute!=='function')fail('Explicit protected read-only probe binding required');
 return async input=>{
  const request=nativeRecoveryProbeRequest(Object.fromEntries(scopeKeys.split(',').map(key=>[key,input?.[key]])));if(request.installationId!==installationId||request.assignedActor!==assignedActor)fail('Read-only recovery probe belongs to another installation or actor');
  const remaining=Math.min(6000,(input.deadlineAtMs??now()+6000)-now());if(!Number.isFinite(remaining)||remaining<1)fail('Original read-only probe deadline elapsed');
  const result=await execute(process.execPath,[probeModule,'--binding',bindingPath,'--binding-digest',bindingDigest,'--function',request.functionId,'--request',JSON.stringify(request)],{timeout:Math.floor(remaining),killSignal:'SIGKILL',maxBuffer:65536,encoding:'utf8',windowsHide:true});
  if(typeof result?.stdout!=='string'||Buffer.byteLength(result.stdout)>65536)fail('Native read-only proof exceeded its output bound');const proof=JSON.parse(result.stdout);if(proof.installationId!==request.installationId||proof.functionId!==request.functionId||proof.sourceId!==request.sourceId||proof.optionId!==request.optionId||proof.assignedActor!==request.assignedActor||proof.requestId!==request.requestId||!['pass','fail','waiting','blocked','unknown'].includes(proof.status)||!token(proof.proofId)||!token(proof.reasonCode)||typeof proof.checkedAt!=='string'||!Number.isFinite(Date.parse(proof.checkedAt)))fail('Native child returned a foreign or invalid original proof');return proof;
 };
}
export function createNativeRecoveryHostFactory({bindingPath,execute=executeFile,requestGateway=null,calendarBinding=null,now=Date.now}={}){
 const loaded=loadNativeRecoveryBinding(bindingPath),{binding,portalConfig}=loaded,r=binding.retainedSession;
 if(binding.calendarStatus){const c=binding.calendarStatus;if(!keys(calendarBinding,'installationId,sourceId,cachePath,cacheBinding')||calendarBinding.installationId!==binding.installationId||calendarBinding.sourceId!==c.sourceId||calendarBinding.cachePath!==c.cachePath||calendarBinding.cacheBinding!==c.cacheBinding)fail('Calendar recovery must match the actual canonical reader binding');}
 const gateway=requestGateway??createNativeRecoveryGateway({rpcModule:portalConfig.connectionOperator.rpcModule,configPath:portalConfig.connectionOperator.configPath});
 const retainedAgent=createNativeRetainedOperator({installationId:binding.installationId,...r,requestGateway:gateway,now}),probe=createNativeRecoveryProbeExecutor({bindingPath,bindingDigest:loaded.bindingDigest,installationId:binding.installationId,assignedActor:r.assignedActor,execute,now});
 return({portalConfig:current})=>{
  if(digest(current)!==loaded.configurationDigest)fail('Native recovery bootstrap configuration changed; re-read the protected binding');
  const invoke=async(callback,input,{timeoutMs})=>{if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>8000)fail('Native recovery operation budget refused');return callback({...input,deadlineAtMs:now()+timeoutMs});};
  // No custom callback crosses the process boundary: the registered read-only
  // functions execute in the fixed child module; only native RPC callbacks run here.
  const options=createNativePortalRecoveryOptions({portalConfig:current,historicalReceipt:binding.historicalReceipt,retainedAgent,invoke,now});
  const calendar=createNativeCalendarRecoveryFunction({binding,now});if(calendar)options.functions.push(calendar);
  return{...options,functions:options.functions.map(fn=>({...fn,check:input=>probe(input)}))};
 };
}

/** Fixed cache-only calendar child: no provider read or extra connection/widget grant. */
export function createNativeCalendarRecoveryFunction({binding,now=Date.now}={}){
 const c=binding?.calendarStatus;if(!c)return null;
 return createCalendarRecoveryFunction({installationId:binding.installationId,sourceId:c.sourceId,optionId:c.optionId,assignedActor:binding.retainedSession.assignedActor,expectedCacheBinding:c.cacheBinding,now,readCache:()=>{try{return privateJson(c.cachePath,2000000);}catch(error){if(error.code==='ENOENT')return null;throw error;}}});
}
