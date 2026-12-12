#!/usr/bin/env node
/** Internal one-shot probe. No network/model/business writes, eval or arbitrary registry. */
import{resolve}from'node:path';import{fileURLToPath}from'node:url';
import{loadNativeRecoveryBinding,nativeRecoveryProbeRequest,createNativeCalendarRecoveryFunction}from'./native-recovery-host.mjs';import{createNativePortalRecoveryOptions}from'./native-portal-recovery.mjs';
export async function runNativeRecoveryProbe({bindingPath,expectedBindingDigest,functionId,request}={}){
 request=nativeRecoveryProbeRequest(request);if(request.functionId!==functionId)throw Error('Native probe function identity mismatch');const{binding,portalConfig,bindingDigest}=loadNativeRecoveryBinding(bindingPath);if(typeof expectedBindingDigest!=='string'||expectedBindingDigest!==bindingDigest)throw Error('Protected recovery binding changed before the original probe');if(request.installationId!==binding.installationId||request.assignedActor!==binding.retainedSession.assignedActor)throw Error('Native probe scope mismatch');
 const noDispatch=async()=>{throw Error('Read-only probe cannot dispatch an agent');},options=createNativePortalRecoveryOptions({portalConfig,historicalReceipt:binding.historicalReceipt,retainedAgent:{notifyAssigned:noDispatch,remindAssigned:noDispatch,reconcileAdmission:noDispatch},invoke:async(fn,input)=>fn(input)});const calendar=createNativeCalendarRecoveryFunction({binding});if(calendar)options.functions.push(calendar);const fn=options.functions.find(fn=>fn.id===functionId);
 if(!fn||fn.sourceId!==request.sourceId||fn.optionId!==request.optionId||fn.assignedActor!==request.assignedActor)throw Error('Native probe source or role differs from the registered binding');return fn.check(request);
}
export async function nativeRecoveryProbeMain(argv=process.argv.slice(2)){
 if(argv.length!==8||argv[0]!=='--binding'||argv[2]!=='--binding-digest'||argv[4]!=='--function'||argv[6]!=='--request'||Buffer.byteLength(argv[7])>4096)throw Error('Use the fixed internal native recovery probe');
 const result=await runNativeRecoveryProbe({bindingPath:argv[1],expectedBindingDigest:argv[3],functionId:argv[5],request:JSON.parse(argv[7])});process.stdout.write(JSON.stringify(result)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))nativeRecoveryProbeMain().catch(()=>{process.stderr.write('Native read-only recovery proof could not be confirmed.\n');process.exitCode=1;});
