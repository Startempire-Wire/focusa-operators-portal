import { readFileSync } from 'node:fs';
import { currentOfficeProjections, evaluateOfficeProjection } from './office-current.mjs';

const schemas=new Set(['portal.office.projection.v1']);
const kinds=new Set(['routine','assignment','schedule','run','attention','evidence','outcome','document']);
const freshness=new Set(['fresh','stale','unknown','unavailable']);
const states=new Set(['proposed','pilot','enabled','paused','blocked','retired','ready','running','waiting','failed','verified','accepted','resolved','unknown']);
const text=(value,max=256)=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\u0000-\u001f]/.test(value);
function ref(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_ref');
  const keys=['domain','environment','tenant','kind','id'];
  if(Object.keys(value).some(key=>!keys.includes(key))||!keys.every(key=>text(value[key])))throw Error('invalid_ref');
  return Object.fromEntries(keys.map(key=>[key,value[key]]));
}
export function validateOfficeProjection(value){
  const keys=['schema','source_ref','source_revision','producer','producer_version','observed_at','expires_at','freshness','correlation_id','state','summary','related_refs','capabilities'];
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key)))throw Error('invalid_projection');
  if(!schemas.has(value.schema)||!kinds.has(value.source_ref?.kind)||!freshness.has(value.freshness)||!states.has(value.state))throw Error('unsupported_projection');
  for(const key of ['source_revision','producer','producer_version','correlation_id','summary'])if(!text(value[key]))throw Error('invalid_projection');
  if(!Number.isFinite(Date.parse(value.observed_at))||!Number.isFinite(Date.parse(value.expires_at))||Date.parse(value.expires_at)<=Date.parse(value.observed_at))throw Error('invalid_time');
  if(!Array.isArray(value.related_refs)||value.related_refs.length>32)throw Error('invalid_refs');
  if(!value.capabilities||typeof value.capabilities!=='object'||Array.isArray(value.capabilities)||Object.keys(value.capabilities).some(key=>!['read','request_schedule_pause'].includes(key))||typeof value.capabilities.read!=='boolean'||typeof value.capabilities.request_schedule_pause!=='boolean'||(value.capabilities.request_schedule_pause&&value.source_ref.kind!=='schedule'))throw Error('invalid_capabilities');
  return {schema:value.schema,source_ref:ref(value.source_ref),source_revision:value.source_revision,producer:value.producer,producer_version:value.producer_version,observed_at:value.observed_at,expires_at:value.expires_at,freshness:value.freshness,correlation_id:value.correlation_id,state:value.state,summary:value.summary,related_refs:value.related_refs.map(ref),capabilities:{read:value.capabilities.read,request_schedule_pause:value.capabilities.request_schedule_pause}};
}
export function unavailableOfficeSnapshot(){return {available:false,exportedAt:null,revision:null,stale:true,partial:true,projections:[]};}
export function readOfficeSnapshot(path,now=Date.now()){
  try{
    const value=JSON.parse(readFileSync(path,'utf8'));
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['schema','exported_at','revision','partial','projections'].includes(key))||value.schema!=='portal.office.snapshot.v1'||!text(value.revision)||!Number.isFinite(Date.parse(value.exported_at))||typeof value.partial!=='boolean'||!Array.isArray(value.projections)||value.projections.length>50)throw Error('invalid_snapshot');
    const projections=value.projections.map(validateOfficeProjection), identities=new Set();
    for(const item of projections){const identity=JSON.stringify(['domain','environment','tenant','kind','id'].map(key=>item.source_ref[key]));if(identities.has(identity))throw Error('duplicate_source_ref');identities.add(identity);}
    const auditProjections=projections.map(projection=>({projection:evaluateOfficeProjection(projection,now),publishedFreshness:projection.freshness}));
    return {available:true,exportedAt:value.exported_at,revision:value.revision,stale:Date.parse(value.exported_at)>now||now-Date.parse(value.exported_at)>600000,partial:value.partial,projections:currentOfficeProjections(auditProjections.map(item=>item.projection),now),auditProjections};
  }catch{return unavailableOfficeSnapshot();}
}
