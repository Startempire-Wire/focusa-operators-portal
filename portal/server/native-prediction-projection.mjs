/** Native Focusa v0.9.212 PredictionCommitment -> read-only portal projection.
 * Canonical owner: Focusa. Never insert these records into the local history.
 */
const text=(v,max=1000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v);
const date=v=>text(v,80)&&Number.isFinite(Date.parse(v));
const probability=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
const refs=v=>Array.isArray(v)&&v.length<=100&&v.every(x=>text(x,1000));
export function projectNativePredictions(records){
 if(!Array.isArray(records)||records.length>100)throw Error('Bounded native predictions required');
 const predictions=[];let omitted=0;const seen=new Set();
 for(const r of records){
  const c=r?.confidence,i=r?.information_set;
  if(!r||!text(r.commitment_id,200)||seen.has(r.commitment_id)||!text(r.question_id,200)||!text(r.predicted_outcome,4000)||!date(r.committed_at)||!c||!['forecast_probability','evidence_confidence','source_reliability','model_confidence'].every(k=>probability(c[k]))||c.resolution_confidence!==null&&!probability(c.resolution_confidence)||!i||!text(i.information_set_id,200)||!Number.isSafeInteger(i.version)||i.version<1||!text(i.as_of_claim_ref)||!refs(i.evidence_refs)||!refs(r.evidence_refs)||!text(r.receipt_ref)||!text(r.resolver_policy_ref)||!text(r.scoring_policy_ref)){omitted++;continue;}
  seen.add(r.commitment_id);
  predictions.push({origin:'focusa-native',readOnly:true,id:r.commitment_id,questionId:r.question_id,predictedOutcome:r.predicted_outcome,committedAt:r.committed_at,probability:c.forecast_probability,confidence:{evidence:c.evidence_confidence,source:c.source_reliability,model:c.model_confidence,resolution:c.resolution_confidence},informationSet:{id:i.information_set_id,version:i.version,asOfClaimRef:i.as_of_claim_ref,evidenceRefs:[...i.evidence_refs]},evidenceRefs:[...r.evidence_refs],receiptRef:r.receipt_ref,resolverPolicyRef:r.resolver_policy_ref,scoringPolicyRef:r.scoring_policy_ref,outcomeState:'not-read',qualifier:'Native commitment; an outcome or check date is not inferred from this record.'});
 }
 return{schema:'portal-native-predictions.v1',predictions,omitted,complete:false};
}
