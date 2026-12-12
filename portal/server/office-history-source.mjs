import { readFileSync } from 'node:fs';
import { validateOfficeProjection } from './office-source.mjs';
import { evaluateOfficeProjection } from './office-current.mjs';
export function unavailableOfficeHistory(){return{available:false,updatedAt:null,retentionDays:null,entries:[]}}
export function readOfficeHistory(path,now=Date.now()){
 try{
  const value=JSON.parse(readFileSync(path,'utf8'));
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['schema','updated_at','retention_days','entries'].includes(key))||value.schema!=='portal.office.briefing-history.v1'||!Number.isFinite(Date.parse(value.updated_at))||value.retention_days!==30||!Array.isArray(value.entries)||value.entries.length>30)throw Error('invalid_history');
  const identities=new Set(),entries=value.entries.map(entry=>{
   if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(key=>!['revision','observed_at','projections'].includes(key))||typeof entry.revision!=='string'||entry.revision.length>128||!Number.isFinite(Date.parse(entry.observed_at))||!Array.isArray(entry.projections)||entry.projections.length>50)throw Error('invalid_entry');
   if(identities.has(entry.revision))throw Error('duplicate_revision');identities.add(entry.revision);
   const projections=entry.projections.map(validateOfficeProjection);
   return{revision:entry.revision,observedAt:entry.observed_at,projections:projections.map(p=>evaluateOfficeProjection(p,now)),publishedFreshness:projections.map(p=>({source_ref:p.source_ref,source_revision:p.source_revision,freshness:p.freshness}))};
  });
  entries.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));
  return{available:true,updatedAt:value.updated_at,retentionDays:value.retention_days,entries};
 }catch{return unavailableOfficeHistory()}
}
