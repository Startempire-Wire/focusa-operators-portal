/** Native session configuration is a value; the owning native preflight retains authority.
 * New portable consumers must inject an explicit model/credential and resource policy. */
export class NativeSessionConfigBuilder {
 #policy;
 constructor({policy}={}){
  const text=v=>typeof v==='string'&&v.length>0&&v.length<=200&&!/[\x00-\x1f]/.test(v);
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  if(!policy||!text(policy.model?.provider)||!text(policy.model?.model)||!text(policy.model?.authProfileRef)||!['maxWallClockSeconds','maxOutputBytes','maxTokens','maxTurns'].every(k=>positive(policy.resources?.[k])))throw Error('Explicit native model, credential-profile and resource policy required.');
  // Copy only the policy fields this owner supports. No fallback/extra grant can be injected.
  this.#policy=Object.freeze({model:Object.freeze({provider:policy.model.provider,model:policy.model.model,authProfileRef:policy.model.authProfileRef}),resources:Object.freeze(Object.fromEntries(['maxWallClockSeconds','maxOutputBytes','maxTokens','maxTurns'].map(k=>[k,policy.resources[k]])))});
 }
 build({projectRoot,continuityId,roleProfileRef,mission,displayName,actor}){
  const policy=this.#policy;
 if(![projectRoot,continuityId,roleProfileRef,mission,displayName,actor].every(v=>typeof v==='string'&&v))throw Error('Source-owned native session bindings required.');
 return{config:{schema:'focusa.silent_session_config.v1',identity:{display_name:displayName,project_root:projectRoot,continuity_id:continuityId,work_item_ref:null,mission,agent_identity_ref:'openclaw:'+actor,role_profile_ref:roleProfileRef},harness:{kind:'pi',adapter_version:'1',native_resume_policy:'require'},model:{provider:policy.model.provider,model:policy.model.model,thinking:null,selection_policy:'exact',fallback_policy:'disabled',allowed_fallbacks:[],auth_profile_ref:policy.model.authProfileRef,require_entitlement_preflight:true,require_runtime_model_confirmation:true},workspace:{strategy:'read_only_shared',source_root:projectRoot,worktree_root:null,base_ref:null,branch_name:null,integration_policy:'manual'},bootstrap:{target_profile:'rules_and_context',packet_mode:'session_start',verification_required:true},supervision:{restart_policy:'on_failure',max_process_restarts:0,max_transport_retries:0,retry_backoff_seconds:2,soft_pause_timeout_seconds:30,graceful_stop_timeout_seconds:30,checkpoint_interval_seconds:300,checkpoint_event_interval:250,waiting_input_timeout_seconds:180,silent_output_warning_seconds:60},resources:{priority:0,max_wall_clock_seconds:policy.resources.maxWallClockSeconds,max_cpu_percent:null,max_memory_bytes:null,max_pids:null,max_disk_bytes:null,max_output_bytes:policy.resources.maxOutputBytes,max_tokens:policy.resources.maxTokens,max_cost_usd:null,max_turns:policy.resources.maxTurns},output:{persist_stdout:true,persist_stderr:true,persist_semantic_events:true,chunk_max_bytes:1048576,chunk_max_seconds:60,redaction_profile_ref:'default',operator_projection_budget:4096,raw_retention_policy_ref:'raw-default'},governance:{context_authority_required:true,risky_mutation_preflight_required:true,destructive_actions_allowed:false,writer_lease_required:true,completion_receipt_required:true,evidence_policy_ref:'required',policy_locks:[]},notifications:{waiting_input:true,blocked:true,failed:true,completed:true,model_mismatch:true,budget_pressure:true,channels:[]},retention:{policy_ref:'default',evidence_hold:false}},layers:[]};
 }
}

/** Named compatibility policy for the historical bounded lane, never a portable default. */
export const LEGACY_BOUNDED_NATIVE_SESSION_POLICY=Object.freeze({model:Object.freeze({provider:'openai-codex',model:'gpt-6.1-sol',authProfileRef:'pi-runtime'}),resources:Object.freeze({maxWallClockSeconds:180,maxOutputBytes:1048576,maxTokens:16000,maxTurns:4})});
export function legacyBoundedNativeSessionConfig(input){return new NativeSessionConfigBuilder({policy:LEGACY_BOUNDED_NATIVE_SESSION_POLICY}).build(input);}
/** @deprecated Compatibility alias; use NativeSessionConfigBuilder with explicit policy. */
export function boundedNativeSessionConfig(input){return legacyBoundedNativeSessionConfig(input);}
