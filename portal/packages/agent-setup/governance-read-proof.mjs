/** Pure setup evidence checks. No CLI, network, project selection, credentials or writes. */
import {isAbsolute,resolve} from 'node:path';
import {validatePredictionScope} from '../../server/prediction-history.mjs';
const fail=message=>{throw Error(message);};
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function planFocusaReadChecks({binary,scope,limit=1}={}){
 const binding=validatePredictionScope(scope),root=binding.root_scope.root_path;
 if(typeof binary!=='string'||!isAbsolute(binary)||resolve(binary)!==binary||!isAbsolute(root)||resolve(root)!==root||root==='/'||!Number.isInteger(limit)||limit<1||limit>100)fail('Explicit trusted executable, canonical project root and bounded limit required.');
 return {verify:{file:binary,args:['project','verify','--cwd',root,'--project-root',root,'--json']},recent:{file:binary,args:['predict','recent','--project-root',root,'--continuity-id',binding.continuity_id,'--limit',String(limit),'--json']},scope:binding,mutationsPlanned:false};
}
export function verifyFocusaReadBinding({binary,scope,marker,identityResult,recentResult,verifyInvocation,recentInvocation,limit=1,now=Date.now(),maxAgeMs=900000}={}){
 const plan=planFocusaReadChecks({binary,scope,limit}),root=plan.scope.root_scope,i=identityResult?.project_identity,b=identityResult?.binding_decision,v=identityResult?.verification;
 if(!equal(verifyInvocation,plan.verify)||!equal(recentInvocation,plan.recent))fail('Only the explicit verified project and continuity invocation is accepted.');
 if(identityResult?.status!=='completed'||identityResult.canonical!==true||identityResult.degraded!==false||v?.verified!==true||!Number.isInteger(v.matching_independent_signals)||v.matching_independent_signals<2||i?.status!=='verified'||i.confidence!=='high'||!Array.isArray(i.mismatches)||i.mismatches.length||!i.scope_ref||Object.entries(root).some(([key,value])=>i.scope_ref[key]!==value)||i.project_root!==root.root_path||i.canonical_name!==root.canonical_name||i.fingerprint!==root.fingerprint)fail('The project verification did not confirm this exact canonical scope.');
 if(b?.state!=='BOUND'||b.verification_status!=='verified'||b.permitted_capability_tier!=='scoped'||b.selected_project_root!==root.root_path||b.ambiguous!==false||b.requires_confirmation!==false||!Array.isArray(b.rejection_reasons)||b.rejection_reasons.length)fail('The exact project is not bound for scoped reads.');
 if(!marker||marker.schema!=='focusa.project.v2'||marker.project_root!==root.root_path||marker.project_id!==i.project_id||root.scope_id!=='project:'+marker.project_id||marker.canonical_name!==root.canonical_name||marker.continuity_id!==plan.scope.continuity_id)fail('The existing project marker does not confirm the requested continuity.');
 const verifiedAt=i.verified_at,time=Date.parse(verifiedAt);if(typeof verifiedAt!=='string'||!Number.isFinite(time)||!Number.isSafeInteger(now)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<60000||maxAgeMs>86400000||time>now+60000||now-time>maxAgeMs)fail('The project verification evidence is missing or no longer current.');
 if(recentResult?.canonical!==true||recentResult.status!=='completed'||!Number.isSafeInteger(recentResult.sequence)||recentResult.sequence<0||!Array.isArray(recentResult.predictions)||recentResult.predictions.length>limit)fail('The explicit workstream read did not return a canonical bounded result.');
 return {serverBinding:structuredClone(plan.scope),evidence:{verifiedAt,matchingIndependentSignals:v.matching_independent_signals,bindingState:'BOUND',scopeAssurance:'exact verified project plus existing marker continuity and trusted explicit CLI arguments',recentSequence:recentResult.sequence,predictionCount:recentResult.predictions.length},publicSummary:{source:'Focusa',state:'checked',checkedAt:verifiedAt,predictionCount:recentResult.predictions.length,forecastWritesEnabled:false},mutationsExecuted:false};
}
export function planUiAiReadChecks(endpoint){
 let url;try{url=new URL(endpoint);}catch{fail('An explicit cloud loopback UIAI endpoint is required.');}
 if(url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||!url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash)fail('Use the assigned cloud loopback UIAI endpoint, without credentials or extra paths.');
 return {checks:[{method:'GET',url:new URL('/health',url).href,purpose:'runtime-health'},{method:'GET',url:new URL('/api/health/browser',url).href,purpose:'browser-health'}],networkExecuted:false,health:'not-checked',browserRendering:'not-tested'};
}
