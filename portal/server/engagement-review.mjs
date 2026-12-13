// Evaluation only. No network, deployment, charge, signature or source access.
import { createHash } from 'node:crypto';
import { createScopedReportReader } from './scoped-report-reader.mjs';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const catalog = JSON.parse(read('website-review/data/deployment-bom.json')).modules;
const templates = read('docs/operator-engagement-agreement-templates.md');
const digest = s => createHash('sha256').update(s).digest('hex');
function requireThat(condition,code){ if(!condition) throw Error(code); }
const token = s => typeof s==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(s);
export function assessment(snapshot){
  const {workflows, sources, tasks, revision, id, starterDigest} = snapshot;
  requireThat(snapshot.synthetic===true && token(id) && token(revision) && /^[a-f0-9]{64}$/.test(starterDigest),'fixture_only');
  requireThat(workflows.length>0 && workflows.length<=3 && sources.length<=3,'scope_review');
  for(const list of [workflows,sources,tasks]) requireThat(list.every(r=>token(r.id)) && new Set(list.map(r=>r.id)).size===list.length,'invalid_identity');
  requireThat(workflows.every(w=>tasks.some(t=>t.workflow===w.id)),'unmapped_workflow');
  requireThat(tasks.some(t=>t.module==='OD-013') && tasks.some(t=>t.module==='OD-036'),'portal_and_training_required');
  const ordered=[], done=new Set(), unresolved=[];
  while(ordered.length<tasks.length){
    const t=tasks.find(t=>!done.has(t.id)&&t.after.every(k=>done.has(k)));
    requireThat(t,'cycle_or_missing_dependency');
    const module=catalog.find(m=>m.id===t.module);
    requireThat(module && t.basis && t.owner && t.role && Number.isSafeInteger(t.qty)&&t.qty>0,'invalid_task');
    const w=workflows.find(w=>w.id===t.workflow);
    requireThat(w && w.sources.length && w.sources.every(k=>sources.some(s=>s.id===k)),'missing_source');
    const covered=w.sources.every(k=>sources.some(s=>s.id===k && s.status==='observed' && token(s.evidence)));
    let expected=null;
    if(covered && t.hours!==null){
      const [o,m,p]=t.hours;
      requireThat(t.hours.length===3 && t.hours.every(Number.isFinite) && 0<=o&&o<=m&&m<=p,'invalid_effort');
      expected=(o+4*m+p)*t.qty/6;
    }else unresolved.push(t.id);
    ordered.push({...t,name:module.name,acceptance:module.proof,expected,covered});done.add(t.id);
  }
  const total=unresolved.length?null:ordered.reduce((n,t)=>n+t.expected,0);
  const report={id,revision,starterDigest,scope:'Standalone assessment. Proposed implementation only; no installation, billing or access grant.',workflows,sources,ordered,unresolved,total,calendar:'Conditional on staffing and customer review. Hours are not elapsed time.',terms:'Provisional assumptions, not a quote. Legacy agreements control. Training and ongoing support are separately bounded.'};
  // A sample assessment is never a grant, a scheduler request or evidence of delivery.
  const plan=snapshot.firstOutcome;
  if(plan!==undefined){
    const workflow=workflows.find(w=>w.id===plan?.workflow);
    requireThat(workflow && typeof workflow.goal==='string' && workflow.goal.trim(),'invalid_first_workflow');
    const text=key=>{
      const value=plan[key];
      requireThat(typeof value==='string' && value.trim() && value.length<=500,'invalid_first_outcome');
      return value.trim();
    };
    const prerequisites=workflow.sources.map(id=>{
      const source=sources.find(s=>s.id===id);
      return {id,observed:source.status==='observed' && token(source.evidence),liveGrant:false};
    });
    report.firstOutcome={workflow:workflow.id,goal:workflow.goal,owner:text('owner'),
      prerequisites,baseline:plan.baseline==null?null:text('baseline'),
      supervisedCheck:text('supervisedCheck'),exceptions:text('exceptions'),
      routine:text('routine'),expansion:text('expansion'),
      status:prerequisites.every(p=>p.observed)?'proposal_only':'evidence_missing',
      verified:false,scheduled:false,accepted:false};
  }
  const bytes=JSON.stringify(report,null,2);
  return {bytes,sha256:digest(bytes),report};
}
export function outcomeRows(plan){
  if(!plan)return [['First outcome','Choose one measurable result with the customer before commissioning.']];
  return [
    ['Customer goal',plan.goal],['Responsible reviewer',plan.owner],
    ['Baseline',plan.baseline??'Not measured. Establish a baseline before claiming improvement.'],
    ['Required sources',plan.prerequisites.map(p=>`${p.id}: ${p.observed?'sample evidence only':'missing evidence'}; no live grant`).join('; ')],
    ['Before access','Confirm signed scope, confidentiality, applicable data terms and source-specific read permission.'],
    ['Supervised check',plan.supervisedCheck],['Stop and review',plan.exceptions],
    ['Candidate routine',plan.routine],['Separate expansion',plan.expansion],
    ['Decision','Not run, scheduled or accepted. A first result does not authorize payment or replace deployment acceptance.']
  ];
}
export function agreementPack(id,revision){
  requireThat(token(id)&&token(revision),'invalid_scope');
  const revisionHash=digest(templates);
  requireThat(revisionHash==='1cc46fa5dd9423fa6b2cea4f118c7a7ae9c811b2f2922348677748b8cc40f78b','unreviewed_template_revision');
  const parts=templates.split(/^## (?=T\d\d — )/m).slice(1);
  requireThat(parts.length===10 && parts[5].includes('### T06-A'),'incomplete_pack');
  return parts.map((text,i)=>{
    const code='T'+String(i+1).padStart(2,'0');
    requireThat(text.startsWith(code+' — '),'template_order');
    const bytes=`SYNTHETIC • NOT FOR SIGNATURE • OWNER AND COUNSEL REVIEW REQUIRED\n${id} / ${revision} / template SHA256 ${revisionHash}\n\n## ${text.split('\n## Legal reference')[0]}`;
    return {code,bytes,sha256:digest(bytes)};
  });
}
// Use only server-composed identities and immutable bindings. Not an authentication provider.
export function reviewRoom({snapshot, members, session, now=Date.now}){
  const {id,revision}=snapshot;
  const tenant=snapshot.tenant;
  requireThat(token(tenant) && members.every(m=>m.tenant===tenant),'foreign_tenant');
  const pack=agreementPack(id,revision), result=assessment(snapshot);
  const grants=new Map(members.map(m=>[m.actor,structuredClone(m)]));
  requireThat(grants.size===members.length && new Set(members.map(m=>m.tenant)).size===1 && members.every(m=>token(m.tenant)&&token(m.actor)&&m.engagement===id&&Array.isArray(m.roles)&&m.roles.every(token)),'invalid_membership');
  const events=[];
  async function identity(request){
    const s=await session(request), m=grants.get(s?.actor);
    requireThat(m && token(s.actor) && s.verified===true && s.revoked===false && Number.isSafeInteger(s.expires) && s.expires>now() && s.tenant===m.tenant && m.engagement===id && s.engagement===id,'private');
    return m;
  }
  const reader=createScopedReportReader({installationId:id,canRead:a=>grants.get(a)?.roles.includes('reviewer')===true,read:async({id:key})=>key===result.sha256.slice(0,32)?{status:200,body:{draft:result.bytes,digest:result.sha256}}:{status:404}});
  return {
    async report(request){const m=await identity(request);return reader.read({actor:m.actor,id:result.sha256.slice(0,32)});},
    async simulate(request,action){
      const m=await identity(request);
      requireThat(request.csrfVerified===true && request.method==='POST' && revision===action.revision,'stale_or_unverified');
      const doc=pack.find(d=>d.code===action.code);
      requireThat(doc && doc.sha256===action.digest && action.intent===true,'explicit_intent_required');
      const roles={accept:'signer',sign:'signer',revise:'signer',decline:'signer',countersign:'provider',revoke:'sourceOwner',correct:'reviewer'};
      requireThat(Object.hasOwn(roles,action.type),'unknown_action');
      const role=roles[action.type];
      requireThat(role && m.roles.includes(role),'role');
      const prior=events.filter(e=>e.code===doc.code);
      requireThat(!prior.some(e=>['revise','decline','correct','revoke'].includes(e.type)),'reissue_required');
      if(doc.code==='T07' && ['accept','sign','countersign'].includes(action.type)){
        const acknowledgment=events.filter(e=>e.code==='T06');
        requireThat(!acknowledgment.some(e=>['revise','decline'].includes(e.type)) &&
          acknowledgment.some(e=>e.type==='sign' && e.limitsConfirmed &&
            (action.type==='countersign' || e.actor===m.actor)),'understanding_first');
      }
      if(action.type==='sign'){
        requireThat(prior.some(e=>e.type==='accept'&&e.actor===m.actor),'accept_first');
        if(doc.code==='T06')requireThat(action.limitsConfirmed===true,'capability_review_required');
        if(doc.code==='T06')requireThat(Array.isArray(action.responses)&&action.responses.length===5&&action.responses.every(x=>typeof x==='string'&&x.trim()&&x.length<=500),'understanding_required');
      }
      if(action.type==='countersign')requireThat(prior.some(e=>e.type==='sign'&&e.actor!==m.actor),'independent_signer_required');
      if(action.type==='revoke')requireThat(doc.code==='T02' && m.sources.includes(action.source),'source');
      if(action.type==='correct')requireThat(doc.code==='T09','acceptance_only');
      requireThat(!prior.some(e=>e.type===action.type && e.actor===m.actor),'duplicate');
      const record={synthetic:true,legalEffect:false,actor:m.actor,role,id,revision,code:doc.code,digest:doc.sha256,type:action.type,at:now(),previous:events.at(-1)?.hash??null};
      if(doc.code==='T06'&&action.type==='sign'){
        record.responses=action.responses.map(x=>x.trim());
        record.limitsConfirmed=true;
      }
      if(doc.code==='T07' && ['accept','sign'].includes(action.type)){
        record.understandingRef=events.find(e=>e.code==='T06'&&e.type==='sign'&&e.actor===m.actor).hash;
      }
      if(action.type==='revoke')record.source=action.source;
      record.hash=digest(JSON.stringify(record));events.push(record);return structuredClone(record);
    }
  };
}
