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
  const bytes=JSON.stringify(report,null,2);
  return {bytes,sha256:digest(bytes),report};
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
  requireThat(grants.size===members.length && new Set(members.map(m=>m.tenant)).size===1 && members.every(m=>token(m.tenant)&&m.engagement===id),'invalid_membership');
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
      if(doc.code==='T06'&&action.type==='sign')record.responses=action.responses.map(x=>x.trim());
      if(action.type==='revoke')record.source=action.source;
      record.hash=digest(JSON.stringify(record));events.push(record);return structuredClone(record);
    }
  };
}
