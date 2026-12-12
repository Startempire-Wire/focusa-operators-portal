/** Read projection of canonical learning/calibration, never a promotion decision. */
const text=v=>typeof v==='string'&&v.length>0&&v.length<=4000;
const map=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=1000;
export function projectNativeLearning(value){
 if(value?.canonical!==true||value.status!=='completed'||!Number.isSafeInteger(value.sequence)||!map(value.learning)||!map(value.candidates))throw Error('Canonical learning read required');
 const records=[];let omitted=0;
 for(const r of Object.values(value.learning)){
  if(!text(r?.learning_id)||!text(r.content)||!['active','superseded','revoked','rolled_back','failed'].includes(r.status)||!text(r.receipt_ref)||!text(r.review_at_claim_ref)||!text(r.expiry_claim_ref)||!Array.isArray(r.evidence_refs)||r.evidence_refs.length>100||!r.evidence_refs.every(text)||!map(r.applicability)){omitted++;continue;}
  records.push({id:r.learning_id,content:r.content,status:r.status,reviewClaimRef:r.review_at_claim_ref,expiryClaimRef:r.expiry_claim_ref,evidenceRefs:[...r.evidence_refs],receiptRef:r.receipt_ref,qualifier:'Native learning record. Applicability and review/expiry claims need checking before use in a new plan.'});
 }
 return{schema:'portal-native-learning.v1',status:'connected',sequence:value.sequence,candidateCount:Object.keys(value.candidates).length,records,omitted,complete:false};
}
export function projectNativeCalibration(value){
 if(value?.canonical!==true||value.status!=='completed'||!map(value.evaluations))throw Error('Canonical evaluation read required');
 const evaluations=[];let omitted=0;
 for(const r of Object.values(value.evaluations)){
  if(!text(r?.evaluation_id)||!text(r.commitment_id)||!text(r.resolution_id)||!text(r.scoring_policy_ref)||typeof r.canonical_score!=='number'||!Number.isFinite(r.canonical_score)||typeof r.correct!=='boolean'||!text(r.evaluated_at)||!Number.isFinite(Date.parse(r.evaluated_at))||!text(r.receipt_ref)){omitted++;continue;}
  evaluations.push({id:r.evaluation_id,predictionId:r.commitment_id,resolutionId:r.resolution_id,score:r.canonical_score,correct:r.correct,scoringPolicyRef:r.scoring_policy_ref,evaluatedAt:r.evaluated_at,receiptRef:r.receipt_ref});
 }
 return{schema:'portal-native-calibration.v1',status:'connected',evaluations,omitted,complete:false,qualifier:'Original native evaluations, separate from owner usefulness. No aggregate accuracy is inferred across scoring policies.'};
}
