/** Bounded assignment adaptation of the existing SOVOS packet design; not a native grant. */
export const WORKFORCE_LINEAGE=Object.freeze({repository:'Startempire-Wire/agent-driven-life-business-os',revision:'8532ee90d7d5629c603747a7c60ec18f59c214c7',catalogue:'docs/agent-os-golden-path/09-composable-ai-workforce-catalogue-and-client-assignment-matrix.md',blueprintSchema:'contracts/operator-routine-blueprint.v1.schema.json',instanceSchema:'contracts/operator-routine-instance.v1.schema.json'});
/** @param {any} value */
export function validateWorkforceAssignment(value){
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='acceptanceCriteria,desiredOutcome,sourceNotes'||typeof value.desiredOutcome!=='string'||!value.desiredOutcome.trim()||value.desiredOutcome.length>1000||typeof value.sourceNotes!=='string'||value.sourceNotes.length>4000||!Array.isArray(value.acceptanceCriteria)||value.acceptanceCriteria.length<1||value.acceptanceCriteria.length>8||value.acceptanceCriteria.some(v=>typeof v!=='string'||!v.trim()||v.length>500))throw Object.assign(Error('Add a clear outcome, source notes and one to eight acceptance checks.'),{status:400});
 return{desiredOutcome:value.desiredOutcome,acceptanceCriteria:[...value.acceptanceCriteria],sourceNotes:value.sourceNotes};
}
/** @param {any} a @param {any} b */
export const workforceAssignmentEqual=(a,b)=>JSON.stringify(validateWorkforceAssignment(a))===JSON.stringify(validateWorkforceAssignment(b));
/** Bindings are source-owner inputs. The browser never chooses these refs or limits. */
/** @param {any} options */
export function compileBoundedWorkforceAssignment({requestId,templateId,task,assignment,submittedAt,bindings}){
 if(!bindings||!['installationId','actor','supervisorRef','sourcePolicyRef','toolPolicyRef','budgetRef','dispatchRef','originalIntentRef','privacyPolicyRef'].every(k=>typeof bindings[k]==='string'&&bindings[k])||!['RES-01','DOC-01','EAA-01','SUP-01','COM-01'].includes(templateId)||!Number.isFinite(Date.parse(submittedAt)))throw Error('Actual assignment bindings are required.');
 const details=validateWorkforceAssignment(assignment),profile=({'RES-01':'Web Research Analyst','DOC-01':'Documentation Steward','EAA-01':'Executive Administrative Assistant','SUP-01':'Support Triage Specialist','COM-01':'Client Communications Coordinator'})[templateId],business=['EAA-01','SUP-01','COM-01'].includes(templateId);
 return{schema:'portal.bounded_assignment_packet.v1',originalRequestId:requestId,installationId:bindings.installationId,actor:bindings.actor,
  role:{profileId:templateId,profileName:profile,adaptation:business?'Job-bounded source-grounded preparation role':templateId==='RES-01'?'Approved-document research subset':'Source-backed draft subset',lineage:WORKFORCE_LINEAGE},
  context:{task,desiredOutcome:details?.desiredOutcome??task,sourceNotes:details?.sourceNotes??'',sourcePolicyRef:bindings.sourcePolicyRef},
  supervision:{operating_partner_ref:bindings.supervisorRef,focusa_assignment_ref:null,workstream_ref:null},
  authority_binding:{actor:bindings.actor,toolPolicyRef:bindings.toolPolicyRef,tools:business?['focusa_context_sources_list','focusa_context_retrieve']:['read_document','search_documents'],consequenceCeiling:'prepare',budget_ref:bindings.budgetRef,grantIssuance:false},
  reliability_binding:{dispatchRef:bindings.dispatchRef,originalIntentRef:bindings.originalIntentRef,overlap_policy:'reconcile',retry:'no-automatic-resubmit',cancellation:'existing-owner-original-job',executionProfile:'bounded-read-draft',timeout_seconds:180,maxTurns:4,maxTokens:16000,maxOutputTokens:1600},
  acceptance:{criteria:details?.acceptanceCriteria??['Return the requested draft with original source dates and clear evidence gaps.','Do not claim a saved document or completed business action.'],evaluation:'supervisor-review-required',businessCompletionVerified:false},
  lifecycle:{compiled_at:submittedAt,compiler_version:'portal-bounded-packet-v1',instance_revision:'1',executionLifespan:'job-bounded',expiryPolicy:'existing-worker-wall-clock-limit',persistentRole:false},
  privacy:{policyRef:bindings.privacyPolicyRef,containsPrivatePayload:true,secretMaterialState:'not-classified',secretPolicy:'Use protected references rather than pasting credentials'},
  nativeRoutineInstance:{schema:'operator.routine_instance.v1',state:'not-materialized',reason:'This is an approved bounded assignment, not a native compiled routine. Native business/domain, Workstream and governed assignment references remain unbound.'}};
}
