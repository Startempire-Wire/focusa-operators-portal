import{assertWorkforceWorkspace}from'./workforce-workspace.mjs';
import {assertWorkTargets,assertWorkDescription} from './work-targets.mjs';
import {assertWorkforceDiagnostics} from './workforce-diagnostics.mjs';
/**
 * @typedef {{state:'current'|'partial'|'unavailable',checkedAt:string,cpu:{usagePercent:number|null,cores:number|null},memory:{usedBytes:number|null,totalBytes:number|null,availableBytes:number|null},disk:{usedBytes:number|null,totalBytes:number|null},workers:{active:number|null,limit:number|null,available:number|null},admission:{allowed:boolean,reason:string}}} WorkforceResources
 */
/** Template fast path, not a replacement for native role/assignment authority. */
export const WORKFORCE_TEMPLATES=Object.freeze([
 {id:'EAA-01',name:'Executive Administrative Assistant',description:'Prepare business paperwork, operating notes and follow-through from the selected source packet.',responsibilities:['Review administrative requests and document gaps','Prepare a source-dated next-step checklist','Separate payroll notices from provider-confirmed payroll results'],requiredInputs:['An admitted business preparation context','A clear outcome and acceptance checks'],output:'A concise administrative review and draft next steps.',acceptanceCriteria:['Use only the selected preparation packet','Retain original dates and label missing provider confirmation','Do not send, file, submit payroll or promise a completed business result'],contextKinds:['client-service','payroll','insurance-admin','community-coordination'],contextRequired:true,legacy:false,taskPackRefs:['TP-PROJECT-01','TP-REPORT-01','TP-MEETING-01'],tools:['Read selected preparation packet'],limits:'One bounded preparation assignment. Staff-role lifecycle is not activated.',boundary:'Preparation only. No professional advice, filings, payments, payroll submission or external commitments.'},
 {id:'SUP-01',name:'Support Triage Specialist',description:'Classify saved client requests and identify missing facts for the selected business context.',responsibilities:['Identify the reported request and supporting evidence','Separate source facts from unconfirmed claims','Route the next review step without taking an external action'],requiredInputs:['An admitted client-service or application context','Original source dates and a requested triage outcome'],output:'A source-qualified triage note and review checklist.',acceptanceCriteria:['Cite the selected source packet and original date','Explain missing evidence and the next responsible review','Do not claim a case is resolved or contact a client'],contextKinds:['client-service','insurance-admin'],contextRequired:true,legacy:false,taskPackRefs:['TP-CUSTOMER-01','TP-INBOX-01'],tools:['Read selected preparation packet'],limits:'One bounded triage assignment. No persistent support desk is activated.',boundary:'Read and prepare only. No mailbox changes, customer sends or promises.'},
 {id:'COM-01',name:'Client Communications Coordinator',description:'Prepare a source-backed follow-through draft for the selected operating context.',responsibilities:['Identify the unresolved request and appropriate next step','Draft clear communication for supervisor review','Keep requested actions separate from completed outcomes'],requiredInputs:['An admitted operating context','Communication purpose and acceptance checks'],output:'A communication draft with source coverage and unresolved checks.',acceptanceCriteria:['Use only the selected preparation packet','Identify statements needing confirmation before sending','Do not send or make new commitments'],contextKinds:['client-service','insurance-admin','community-coordination'],contextRequired:true,legacy:false,taskPackRefs:['TP-FOLLOWUP-01','TP-CUSTOMER-01','TP-EVENT-01'],tools:['Read selected preparation packet'],limits:'One bounded draft assignment. The full communications role is not activated.',boundary:'Draft only. Sending, outreach and customer commitments need their own existing authority.'},

 {id:'RES-01',legacy:true,contextRequired:false,name:'Research analyst',description:'Answer a bounded question from approved documents.',tools:['Read approved documents','Search approved documents'],limits:'Up to 3 minutes per assignment. One bounded worker; read-and-draft tools only.',boundary:'Read and draft only. No sign-in, messages, file changes, website changes or schedules.'},
 {id:'DOC-01',legacy:true,contextRequired:false,name:'Document drafting specialist',description:'Prepare a source-backed text draft for review.',tools:['Read approved documents','Search approved documents'],limits:'Up to 3 minutes per assignment. One bounded worker; read-and-draft tools only.',boundary:'Draft text only. Saving, publishing and sending remain separate authorized actions.'}
]);
/** Optional destination metadata still comes only from an authorized source owner.
 * @param {any} workspace
 */
function assertWorkspaceTargets(workspace){
 if(workspace===undefined||workspace===null)return;
 if(typeof workspace!=='object'||Array.isArray(workspace))throw Error('The worker workspace could not be verified.');
 if(workspace.targets!==undefined)assertWorkTargets(workspace.targets);
 if(workspace.workDescription!==undefined)assertWorkDescription(workspace.workDescription);
}
/** Validate an untrusted protocol envelope before use.
 * @param {any} v
 * @param {string|null} [installationId]
 */
export function assertWorkforceResult(v,installationId){
 if(!v||v.schema!=='portal-workforce.v1'||typeof v.installationId!=='string'||installationId&&v.installationId!==installationId||!/^[a-f0-9]{64}$/.test(v.saveScope)||!['catalog','assignment','not-found','resources','admission-denied','diagnostics'].includes(v.kind))throw Error('The worker result does not match this office.');
 if(v.kind==='diagnostics')assertWorkforceDiagnostics(v.diagnostics);
 if(v.kind==='catalog'&&v.contexts!==undefined)assertWorkforceContexts(v.contexts);
 if(v.kind==='catalog'&&(!Array.isArray(v.templates)||v.templates.some((/** @type {{id?:unknown}|null} */ t)=>!t||!WORKFORCE_TEMPLATES.some(x=>x.id===t.id))||typeof v.canAssign!=='boolean'||!Array.isArray(v.assignments)))throw Error('The worker catalogue could not be verified.');
 if(v.kind==='resources'||v.kind==='admission-denied')assertWorkforceResources(v.resources);
 if(v.kind==='admission-denied'&&(v.resources.admission.allowed||typeof v.requestId!=='string'||v.requestId.length<8||v.requestId.length>160||v.reason!==v.resources.admission.reason||v.assignment!==undefined))throw Error('The worker admission result could not be verified.');
 if(v.kind==='assignment'&&(!v.assignment||typeof v.assignment.requestId!=='string'||typeof v.assignment.state!=='string'||typeof v.assignment.task!=='string'||typeof v.assignment.result!=='string'&&v.assignment.result!==null))throw Error('The assignment result could not be verified.');
 if(v.kind==='assignment')assertWorkspaceTargets(v.assignment?.workspace);
 if(v.kind==='catalog'){for(const assignment of v.assignments??[])assertWorkspaceTargets(assignment?.workspace);if(v.workspaces!==undefined){if(!Array.isArray(v.workspaces)||v.workspaces.length>100)throw Error('The worker workspace list could not be verified.');for(const workspace of v.workspaces){assertWorkspaceTargets(workspace);assertWorkspaceTargets(workspace?.assignment?.workspace);}}}
 if(v.kind==='assignment'&&v.assignment.workspace!==undefined)assertWorkforceWorkspace(v.assignment.workspace,{installationId:v.installationId,requestId:v.assignment.requestId,originActor:v.assignment.originActor??null,state:v.assignment.state});
 if(v.kind==='catalog')for(const assignment of v.assignments)if(assignment.workspace!==undefined)assertWorkforceWorkspace(assignment.workspace,{installationId:v.installationId,requestId:assignment.requestId,originActor:assignment.originActor??null,state:assignment.state});
 return v;
}

/** Compact machine capacity, not host topology or a permission to start work.
 * @param {any} v Untrusted resource DTO; all fields are validated below.
 * @returns {WorkforceResources}
 */
export function assertWorkforceResources(v){
 /** @param {unknown} x @returns {x is number} */
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 /** @param {unknown} x @returns {x is number|null} */
 const nullable=x=>x===null||finite(x);
 /** @param {unknown} x @param {string[]} list @returns {boolean} */
 const keys=(x,list)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===list.sort().join(',');
 const fail=()=>{throw Error('The worker capacity reading could not be verified.');};
 if(!keys(v,['state','checkedAt','cpu','memory','disk','workers','admission'])||!['current','partial','unavailable'].includes(v.state)||!Number.isFinite(Date.parse(v.checkedAt))||!keys(v.cpu,['usagePercent','cores'])||!keys(v.memory,['usedBytes','totalBytes','availableBytes'])||!keys(v.disk,['usedBytes','totalBytes'])||!keys(v.workers,['active','limit','available'])||!keys(v.admission,['allowed','reason'])||typeof v.admission.allowed!=='boolean'||typeof v.admission.reason!=='string'||!v.admission.reason.trim()||v.admission.reason.length>300||/[<>\x00-\x1f]/.test(v.admission.reason))fail();
 for(const x of [v.cpu.usagePercent,v.cpu.cores,...Object.values(v.memory),...Object.values(v.disk),...Object.values(v.workers)])if(!nullable(x))fail();
 if(v.cpu.usagePercent!==null&&v.cpu.usagePercent>100||v.cpu.cores!==null&&v.cpu.cores<=0||v.memory.totalBytes!==null&&(v.memory.totalBytes<=0||v.memory.usedBytes>v.memory.totalBytes||v.memory.availableBytes>v.memory.totalBytes)||v.disk.totalBytes!==null&&(v.disk.totalBytes<=0||v.disk.usedBytes>v.disk.totalBytes))fail();
 for(const x of Object.values(v.workers))if(x!==null&&!Number.isSafeInteger(x))fail();
 if(v.workers.active!==null&&v.workers.limit!==null&&v.workers.available!==Math.max(0,v.workers.limit-v.workers.active))fail();
 if(v.admission.allowed&&(v.state!=='current'||[v.cpu.usagePercent,v.cpu.cores,...Object.values(v.memory),...Object.values(v.disk),...Object.values(v.workers)].some(x=>x===null)||v.workers.available<1))fail();return v;
}

/** @param {string} [reason] @returns {WorkforceResources} */
export function unavailableWorkforceResources(reason='Current capacity could not be fully verified.') {return{state:'unavailable',checkedAt:new Date().toISOString(),cpu:{usagePercent:null,cores:null},memory:{usedBytes:null,totalBytes:null,availableBytes:null},disk:{usedBytes:null,totalBytes:null},workers:{active:null,limit:null,available:null},admission:{allowed:false,reason}};}

/** @param {any} contexts */
export function assertWorkforceContexts(contexts){if(!Array.isArray(contexts)||contexts.length>50||contexts.some((/** @type {any} */ c)=>!c||typeof c.id!=='string'||!/^[-A-Za-z0-9_.:@/]{1,180}$/.test(c.id)||typeof c.name!=='string'||typeof c.kind!=='string'||typeof c.summary!=='string'||!['current','stale','partial'].includes(c.state)||!Number.isFinite(Date.parse(c.observedAt))))throw Error('The admitted business contexts could not be verified.');return contexts;}
