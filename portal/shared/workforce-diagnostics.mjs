/** Redacted native workspace diagnostics, not a repair or execution grant. */
/** @param {unknown} v @param {number} [n] */
const text=(v,n=600)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[<>\x00-\x1f]/.test(v);
/** @param {any} v */
const token=v=>text(v,180)&&/^[-A-Za-z0-9_.:]+$/.test(v);
/** @param {any} value */
export function assertWorkforceDiagnostics(value){
 const fail=()=>{throw Error('The native workspace diagnostics could not be verified.');};
 if(!value||value.schema!=='portal-workforce-diagnostics.v1'||!['current','partial','blocked','unavailable'].includes(value.state)||!Number.isFinite(Date.parse(value.checkedAt))||!value.sources||!Array.isArray(value.checks)||value.checks.length>30||!Array.isArray(value.actions)||value.actions.length>20||Object.keys(value).some(k=>!['schema','state','checkedAt','sources','checks','actions','coverage'].includes(k)))fail();
 const coverage=value.coverage;if(!coverage||!['runtime-readiness-only','selected-worker'].includes(coverage.scope)||typeof coverage.workerVerified!=='boolean'||coverage.requestId!==null&&!token(coverage.requestId)||coverage.originActor!==null&&!token(coverage.originActor)||Object.keys(coverage).some(k=>!['scope','workerVerified','requestId','originActor','nativeTarget','sdkTarget'].includes(k)))fail();
 const target=coverage.nativeTarget;if(target!==null&&(!target||typeof target.sessionId!=='string'||!/^[a-f0-9-]{36}$/.test(target.sessionId)||typeof target.runId!=='string'||!/^[a-f0-9-]{36}$/.test(target.runId)||!Number.isSafeInteger(target.generation)||target.generation<1||Object.keys(target).sort().join(',')!=='generation,runId,sessionId'))fail();
 const sdk=coverage.sdkTarget??null;if(sdk!==null&&(!sdk||typeof sdk.sessionId!=='string'||!/^[a-f0-9-]{36}$/.test(sdk.sessionId)||typeof sdk.jobId!=='string'||!/^[a-f0-9]{32}$/.test(sdk.jobId)||Object.keys(sdk).sort().join(',')!=='jobId,sessionId'))fail();
 if(coverage.scope==='runtime-readiness-only'&&(coverage.workerVerified||target!==null||sdk!==null)||coverage.scope==='selected-worker'&&(!coverage.requestId||target===null&&sdk===null)||coverage.workerVerified&&coverage.scope!=='selected-worker')fail();
 for(const[k,v]of Object.entries(value.sources))if(!['focusaVersion','uiaiVersion','registryDigest'].includes(k)||v!==null&&!text(v,180))fail();
 const ids=new Set();for(const c of value.checks){if(!c||!token(c.id)||ids.has(c.id)||!text(c.label,120)||!['current','partial','blocked','unavailable'].includes(c.state)||c.failureClass!==null&&!token(c.failureClass)||!text(c.summary)||!text(c.sourceOperation,180)||!Array.isArray(c.evidenceRefs)||c.evidenceRefs.length>20||c.evidenceRefs.some((/** @type {unknown} */ r)=>typeof r!=='string'||r.length>240)||!text(c.nextAction)||['businessLabel','businessSummary','businessNextAction'].some(k=>c[k]!==undefined&&!text(c[k],k==='businessLabel'?120:600))||Object.keys(c).some(k=>!['id','label','state','failureClass','summary','sourceOperation','evidenceRefs','nextAction','businessLabel','businessSummary','businessNextAction'].includes(k)))fail();ids.add(c.id);}
 for(const a of value.actions)if(!a||!token(a.id)||!text(a.label,120)||a.operation!=='workforce.diagnostics.read'||typeof a.available!=='boolean'||!text(a.reason)||['businessLabel','businessReason'].some(k=>a[k]!==undefined&&!text(a[k],k==='businessLabel'?120:600))||Object.keys(a).some(k=>!['id','label','operation','available','reason','businessLabel','businessReason'].includes(k)))fail();
 return value;
}
