import {assertWorkforceDiagnostics} from '../shared/workforce-diagnostics.mjs';
import{projectWorkforceWorkspaces}from'./workforce-workspaces.mjs';
import{validateWorkforceAssignment,workforceAssignmentEqual}from'../shared/workforce-assignment.mjs';
import{createHash}from'node:crypto';
import{WORKFORCE_TEMPLATES,assertWorkforceContexts,assertWorkforceResources,unavailableWorkforceResources}from'../shared/workforce-contract.mjs';
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9@._+]{1,120}$/.test(v);
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
/** Authenticated composition over an existing execution owner. No worker or grant store. */
export class WorkforceService {
 #binding;
 constructor({installationId,canAssign,dispatch,readResources=null,readDiagnostics=null,readContexts=null,resolveContext=null,readReadiness=null,readSupplementalActivity=null}={}){
 if(!token(installationId)||typeof canAssign!=='function'||typeof dispatch!=='function'||readResources!==null&&typeof readResources!=='function'||readDiagnostics!==null&&typeof readDiagnostics!=='function'||readContexts!==null&&typeof readContexts!=='function'||resolveContext!==null&&typeof resolveContext!=='function'||readReadiness!==null&&typeof readReadiness!=='function'||readSupplementalActivity!==null&&typeof readSupplementalActivity!=='function')throw Error('Explicit workforce binding required');
 this.#binding=Object.freeze({installationId,canAssign,dispatch,readResources,readDiagnostics,readContexts,resolveContext,readReadiness,readSupplementalActivity});
 this.execute=this.execute.bind(this);
 }
 async execute(actor,input){
  const {installationId,canAssign,dispatch,readResources,readDiagnostics,readContexts,resolveContext,readReadiness,readSupplementalActivity}=this.#binding;
  if(!token(actor)||canAssign(actor)!==true)fail(403,'Worker assignments are not available for this account.');
  const envelope={schema:'portal-workforce.v1',installationId,saveScope:createHash('sha256').update(JSON.stringify({actor,installationId})).digest('hex')};
  if(!input||typeof input!=='object'||Array.isArray(input)||!['catalog','resources','diagnostics','assign','assignment','cancel','steer'].includes(input.operation))fail(400,'Choose a supported worker action.');
  const {operation}=input;
  const keys=['catalog','resources'].includes(operation)?['operation']:operation==='diagnostics'?['operation',...input.requestId!==undefined?['requestId']:[],...input.originActor!==undefined?['originActor']:[]]:operation==='assign'?['operation','requestId','templateId','task']:operation==='steer'?['operation','requestId','controlRequestId','text']:['operation','requestId'];
  if(Object.keys(input).filter(k=>!(operation==='assign'&&['assignment','contextId'].includes(k))&&!(['assignment','cancel','steer'].includes(operation)&&k==='originActor')).sort().join(',')!==keys.sort().join(','))fail(400,'Use only the listed assignment fields.');
  if(operation==='assign'&&input.assignment!==undefined)input={...input,assignment:validateWorkforceAssignment(input.assignment)};
  if(input.originActor!==undefined&&(!['assignment','cancel','diagnostics','steer'].includes(operation)||!token(input.originActor)))fail(400,'Use a valid original worker identity.');
  if(operation==='steer'&&(!token(input.controlRequestId)||input.controlRequestId.length<8||typeof input.text!=='string'||!input.text.trim()||input.text.length>3000))fail(400,'Use a bounded instruction and the original control reference.');
  const capacityRead=async()=>{if(!readResources)return unavailableWorkforceResources();try{return assertWorkforceResources(await readResources({actor,installationId}));}catch{return unavailableWorkforceResources();}};
  if(operation==='diagnostics'&&(input.requestId!==undefined&&(!token(input.requestId)||input.requestId.length<8)||input.originActor!==undefined&&input.requestId===undefined))fail(400,'Use the original worker reference for selected diagnostics.');
  if(operation==='diagnostics'){if(!readDiagnostics)fail(503,'Native workspace diagnostics are not bound for this installation.');return{...envelope,kind:'diagnostics',diagnostics:assertWorkforceDiagnostics(await readDiagnostics({actor,installationId,...input.requestId!==undefined?{requestId:input.requestId}:{},...input.originActor!==undefined?{originActor:input.originActor}:{}}))};}
  if(operation==='resources')return{...envelope,kind:'resources',resources:await capacityRead()};
  if(operation==='catalog'){const readiness=readReadiness?await readReadiness({actor,installationId}):{readyTemplateIds:['RES-01','DOC-01'],route:'unknown',checkedAt:new Date().toISOString(),reason:'Business-role readiness is not bound.'};if(!readiness||!Array.isArray(readiness.readyTemplateIds)||readiness.readyTemplateIds.some(id=>!WORKFORCE_TEMPLATES.some(t=>t.id===id)))fail(503,'Worker readiness could not be verified.');const contexts=readContexts?assertWorkforceContexts(await readContexts({actor,installationId})):[];const assignments=await dispatch({operation:'list',actor,installationId});let workspaces;try{if(readSupplementalActivity)workspaces=projectWorkforceWorkspaces(assignments,WORKFORCE_TEMPLATES,await readSupplementalActivity({actor,installationId,saveScope:envelope.saveScope}),installationId,envelope.saveScope);}catch{}return{...envelope,kind:'catalog',canAssign:readiness.readyTemplateIds.length>0,contexts,readiness,templates:WORKFORCE_TEMPLATES.filter(t=>readiness.readyTemplateIds.includes(t.id)&&(!t.contextRequired||contexts.some(c=>t.contextKinds?.includes(c.kind)))),assignments,...workspaces?{workspaces}:{},coverage:'Business profiles use only admitted source preparations. Staff roles, sending, filing and provider outcomes are not activated by this view.'};}
  if(!token(input.requestId)||input.requestId.length<8)fail(400,'Keep the original assignment reference.');
  if(operation==='assign'&&(!WORKFORCE_TEMPLATES.some(t=>t.id===input.templateId)||typeof input.task!=='string'||!input.task.trim()||input.task.length>6000))fail(400,'Choose an available template and a bounded assignment.');
  if(operation==='assign'){
   // Reconcile the immutable original before gating any new launch. No reservation here.
   const original=await dispatch({operation:'assignment',actor,installationId,requestId:input.requestId});
   if(original){if(original.requestId!==input.requestId||original.templateId!==input.templateId||original.task!==input.task||(original.contextId??null)!==(input.contextId??null)||!workforceAssignmentEqual(original.details,input.assignment))fail(409,'This reference already belongs to a different assignment.');return{...envelope,kind:'assignment',assignment:original};}
   if(readReadiness){const readiness=await readReadiness({actor,installationId});if(!readiness?.readyTemplateIds?.includes(input.templateId))fail(503,'This worker profile is not currently ready. No new worker started.');}
   const profile=WORKFORCE_TEMPLATES.find(t=>t.id===input.templateId);
   if(profile.contextRequired&&!input.contextId)fail(400,'Choose the admitted business context for this profile.');
   if(input.contextId!==undefined){
    if(typeof input.contextId!=='string'||input.contextId.length>180||!readContexts||!resolveContext)fail(403,'This business context is not assigned to this profile.');
    const contexts=assertWorkforceContexts(await readContexts({actor,installationId})),context=contexts.find(c=>c.id===input.contextId);
    if(!context||profile.contextRequired&&!profile.contextKinds.includes(context.kind))fail(403,'This business context is not assigned to this profile.');
    const resolvedContext=await resolveContext({actor,installationId,contextId:input.contextId,templateId:input.templateId});
    if(!resolvedContext||resolvedContext.id!==input.contextId||resolvedContext.kind!==context.kind||!Array.isArray(resolvedContext.sourceContext?.sources))fail(503,'The selected source preparation could not be verified.');
    input={...input,resolvedContext};
   }
   const capacity=await capacityRead();
   if(!capacity.admission.allowed)return{...envelope,kind:'admission-denied',requestId:input.requestId,reason:capacity.admission.reason,resources:capacity};
  }
  const assignment=await dispatch({...input,actor,installationId});
  return{...envelope,kind:assignment?'assignment':'not-found',assignment:assignment??null};
 }
}
/** Backward-compatible factory; the class is the single operation owner. */
export function createWorkforceService(binding={}){return new WorkforceService(binding);}
export async function handleWorkforceHttp({req,url,service,actor}){
 if(!service)return{status:503,body:{error:'Worker assignments could not be checked.'}};
 try{
  let input;
  if(req.method==='GET'){
   if([...url.searchParams.keys()].some(k=>!['operation','requestId','originActor'].includes(k))||[...url.searchParams.keys()].some(k=>url.searchParams.getAll(k).length!==1))fail(400,'Use a supported worker query.');
   input=Object.fromEntries(url.searchParams);input.operation??='catalog';
   if(!['catalog','resources','diagnostics','assignment'].includes(input.operation))fail(405,'Use a confirmed worker action.');
  }else if(req.method==='POST'){
   const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>30000)fail(413,'Keep the assignment short.');chunks.push(chunk);}
   try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'The assignment could not be read.');}
   if(!['assign','cancel','steer'].includes(input?.operation))fail(405,'Use a supported worker action.');
  }else fail(405,'Use a supported worker action.');
  return{status:200,body:await service.execute(actor,input)};
 }catch(error){return{status:error.status??503,body:{error:error.status?error.message:'The original assignment needs checking. It has not been sent again.',code:'workforce_operation_failed'}};}
}
