import{assertWorkTargets,assertWorkDescription}from'./work-targets.mjs';
import{assertWorkforceDiagnostics}from'./workforce-diagnostics.mjs';
/** Validate a scoped projection only. Original execution owners remain authoritative.
 * @param {any} v @param {{installationId:string,requestId:string,originActor:string|null,state?:string}} expected */
export function assertWorkforceWorkspace(v,expected){
 const reject=()=>{throw Error('The selected worker workspace could not be verified.');};
 /** @param {any} x @param {string[]} keys */
 const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
 /** @param {any} x @param {number} [max] */
 const text=(x,max=600)=>typeof x==='string'&&x.length<=max&&!/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x);
 /** @param {any} x */
 const date=x=>x===null||typeof x==='string'&&Number.isFinite(Date.parse(x));
 /** @param {any} x */
 const number=x=>x===null||typeof x==='number'&&Number.isFinite(x)&&x>=0;
 if(!shape(v,['schema','installationId','requestId','originActor','route','template','context','model','tools','budgets','usage','activity','native','controls','controlReceipts','updatedAt','startedAt','targets','workDescription','diagnostics'])||v.schema!=='portal-worker-workspace.v1'||v.installationId!==expected.installationId||v.requestId!==expected.requestId||v.originActor!==expected.originActor||!['focusa-pi','pi-subagent','pi-sdk-fallback','focusa-silent','unknown'].includes(v.route))reject();
 if(!shape(v.template,['id','name','version','sourceRevision'])||!text(v.template.id,100)||!text(v.template.name,200)||v.template.version!==null&&!text(v.template.version,100)||v.template.sourceRevision!==null&&!text(v.template.sourceRevision,100))reject();
 if(v.context!==null&&(!shape(v.context,['id','name','observedAt','coverage','sourceState'])||!text(v.context.id,180)||!text(v.context.name,200)||!date(v.context.observedAt)||!text(v.context.coverage,1000)||v.context.sourceState!==undefined&&!['current','stale','partial'].includes(v.context.sourceState)))reject();
 if(v.model!==null&&(!shape(v.model,['provider','id','confirmed'])||v.model.provider!==null&&!text(v.model.provider,100)||v.model.id!==null&&!text(v.model.id,100)||typeof v.model.confirmed!=='boolean'))reject();
 if(!Array.isArray(v.tools)||v.tools.length>50||v.tools.some((/** @type {any} */ t)=>!shape(t,['name','label','origin','descriptorDigest','boundProjectionDigest','capabilityId','sourceOperation'])||!text(t.name,150)||!text(t.label,200)||!['sdk-custom','focusa-rest-schema','focusa-native-mcp','uiai-native'].includes(t.origin)||t.descriptorDigest!==null&&!/^sha256:[a-f0-9]{64}$/.test(t.descriptorDigest)||t.boundProjectionDigest!==undefined&&!/^sha256:[a-f0-9]{64}$/.test(t.boundProjectionDigest)||t.capabilityId!==undefined&&!text(t.capabilityId,200)||t.sourceOperation!==undefined&&!text(t.sourceOperation,200)))reject();
 if(v.budgets!==null&&(!shape(v.budgets,['wallClockSeconds','maxTurns','maxTokens','maxOutputTokens'])||Object.values(v.budgets).some(x=>!number(x))))reject();
 if(v.usage!==null&&(!shape(v.usage,['tokens','turns','inputTokens','outputTokens','cost'])||Object.values(v.usage).some(x=>!number(x))))reject();
 if(!Array.isArray(v.activity)||v.activity.length>100||v.activity.some((/** @type {any} */ e)=>!shape(e,['sequence','type','at','toolName','businessLabel','state'])||!Number.isSafeInteger(e.sequence)||e.sequence<1||!text(e.type,100)||!date(e.at)||e.toolName!==undefined&&!text(e.toolName,150)||e.businessLabel!==undefined&&!text(e.businessLabel,200)||e.state!==undefined&&!['failed','completed'].includes(e.state)))reject();
 const nativeFields=['route','sessionId','silentSessionId','sdkSessionId','runId','generation','attachmentId','projectScopeVerified','contextId','contextRef','sourceId','sourceEvidenceRef','sourceReceiptRef','roleProfileId','roleRevision','roleEvidenceRef','roleReceiptRef','issuerVersion','reason'];
 if(v.native!==null&&(!shape(v.native,nativeFields)||Object.entries(v.native).some(([k,x])=>!['projectScopeVerified','generation','roleRevision'].includes(k)&&x!==null&&!text(x,300))||v.native.projectScopeVerified!==true||v.context?.id!==v.native.contextId))reject();
 if(!shape(v.controls,['canSteer','canCancel'])||typeof v.controls.canSteer!=='boolean'||typeof v.controls.canCancel!=='boolean'||(v.controls.canSteer||v.controls.canCancel)&&['complete','completed','failed','cancelled','timed_out','outcome_unknown'].includes(expected.state??''))reject();
 if(!Array.isArray(v.controlReceipts)||v.controlReceipts.length>16||v.controlReceipts.some((/** @type {any} */ r)=>!shape(r,['controlRequestId','operation','state','at','reason','text'])||!text(r.controlRequestId,160)||r.operation!=='steer'||!['accepted','transmitting','queued','handled','uncertain','rejected'].includes(r.state)||!date(r.at)||r.reason!==undefined&&r.reason!==null&&!text(r.reason,600)||r.text!==undefined&&!text(r.text,3000)))reject();
 if(!date(v.updatedAt)||!date(v.startedAt))reject();if(v.targets!==undefined)assertWorkTargets(v.targets);if(v.workDescription!==undefined&&v.workDescription!==null)assertWorkDescription(v.workDescription);if(v.diagnostics!==undefined)assertWorkforceDiagnostics(v.diagnostics);return v;
}
