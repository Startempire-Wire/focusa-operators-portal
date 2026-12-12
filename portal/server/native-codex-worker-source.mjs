/** Provider-specific metadata reader behind an injected, actor-bound installation contract. */
import{DatabaseSync}from'node:sqlite';
import{createHash}from'node:crypto';
import{projectNativeCodexWorkers}from'./native-codex-worker-activity.mjs';
import{assertWorkerActivity,unavailableWorkerActivity}from'../shared/worker-activity.mjs';
export const NATIVE_CODEX_METADATA_TABLES=Object.freeze({state:['plugin_state_entries'],agent:['session_nodes'],native:['threads','thread_spawn_edges'],history:['thread_turns','thread_items']});
export function nativeMetadataSchemaFingerprint(db,tables){return createHash('sha256').update(JSON.stringify(tables.map(table=>[table,db.prepare('PRAGMA table_info('+table+')').all().map(c=>[c.name,c.type,c.notnull,c.pk])]))).digest('hex');}
const token=v=>typeof v==='string'&&/^[-A-Za-z0-9_.:@/]{1,180}$/.test(v)&&!v.includes('..');
export class NativeCodexActivityReader {
 #binding;
 constructor(binding=null){
  if(!binding||binding.enabled!==true||binding.provider!=='codex'){this.#binding=null;return;}
  if(binding.schema!=='native-codex-worker-binding.v1'||!token(binding.installationId)||!token(binding.sourceSessionKey)||!token(binding.agentId)||!Array.isArray(binding.viewers)||binding.viewers.some(v=>!token(v))||!binding.paths||!binding.schemaDigests||Object.keys(NATIVE_CODEX_METADATA_TABLES).some(k=>typeof binding.paths[k]!=='string'||!binding.paths[k].startsWith('/')||!/^([a-f0-9]{64})$/.test(binding.schemaDigests[k])))throw Error('Explicit native worker metadata binding required');
  // Snapshot value bindings; later caller mutations cannot widen this reader's audience.
  this.#binding=structuredClone(binding);
 }
 read(context){
  const binding=this.#binding;
  const{actor,installationId,saveScope,now=Date.now()}=context;
  const base=unavailableWorkerActivity(installationId,saveScope);
  if(!binding||installationId!==binding.installationId||!binding.viewers.includes(actor))return base;
  try{
   const source=snapshot(binding);if(!source)return base;
   const rows=projectNativeCodexWorkers(source,{now});
   return assertWorkerActivity({...base,state:rows.some(r=>r.stale)?'partial':'current',checkedAt:new Date(now).toISOString(),workers:rows.map(r=>r.worker),sourceLabel:'Native delegated work',coverage:'Parent-qualified native turn and item metadata, read on demand. Stale activity becomes unknown. Prompts and transcript bodies are not read; a finished native run is not a verified business outcome.'},installationId,saveScope);
  }catch{return base;}
 }
}
/** Callable compatibility adapter over the scoped reader instance. */
export function createNativeCodexActivityReader(binding=null){
 const reader=new NativeCodexActivityReader(binding);return reader.read.bind(reader);
}
function snapshot(binding){
 const{paths,sourceSessionKey:parentSessionKey,agentId,descriptions,parentDescription}=binding;
 const open=[];const db=(kind)=>{const d=new DatabaseSync(paths[kind],{readOnly:true});open.push(d);if(nativeMetadataSchemaFingerprint(d,NATIVE_CODEX_METADATA_TABLES[kind])!==binding.schemaDigests[kind])throw Error('Native metadata schema changed');return d;};
 try{
  const current=db('agent').prepare('SELECT current_session_id FROM session_nodes WHERE session_key=?').get(parentSessionKey);
  if(!current?.current_session_id)throw Error('Parent session metadata unavailable');
  const key='session-key:'+agentId+':'+createHash('sha256').update(parentSessionKey).digest('base64url');
  const binding=db('state').prepare("SELECT json_extract(value_json,'$.state') AS state,json_extract(value_json,'$.sessionId') AS sessionId,json_extract(value_json,'$.binding.threadId') AS threadId FROM plugin_state_entries WHERE plugin_id='codex' AND namespace='app-server-thread-bindings' AND entry_key=?").get(key);
  if(binding?.state!=='active'||binding.sessionId!==current.current_session_id||typeof binding.threadId!=='string')throw Error('Parent generation not verified');
  const native=db('native'),history=db('history'),parentId=binding.threadId;
  const parent=native.prepare('SELECT id,agent_path,created_at_ms,updated_at_ms,created_at,updated_at FROM threads WHERE id=? AND archived=0').get(parentId);
  if(!parent)throw Error('Native parent unavailable');
  const children=native.prepare("SELECT t.id,t.agent_path,t.created_at_ms,t.updated_at_ms,t.created_at,t.updated_at FROM thread_spawn_edges e JOIN threads t ON t.id=e.child_thread_id WHERE e.parent_thread_id=? AND t.archived=0 AND json_extract(CASE WHEN json_valid(t.source) THEN t.source ELSE '{}' END,'$.subagent.thread_spawn.parent_thread_id')=? ORDER BY t.created_at DESC LIMIT 50").all(parentId,parentId);
  if(!children.length)return null;
  const row=(t,parentThreadId,description)=>{
   const turn=history.prepare('SELECT turn_id,status,started_at,completed_at FROM thread_turns WHERE thread_id=? ORDER BY rollout_ordinal DESC LIMIT 1').get(t.id);
   if(!turn)return null;
   const item=history.prepare('SELECT item_type,created_at_ms,started_at_ms,completed_at_ms FROM thread_items WHERE thread_id=? AND turn_id=? ORDER BY rollout_ordinal DESC LIMIT 1').get(t.id,turn.turn_id);
   const observedAtMs=Math.max(t.updated_at_ms??t.updated_at*1000,item?.created_at_ms??0,item?.started_at_ms??0,item?.completed_at_ms??0,turn.completed_at?turn.completed_at*1000:0);
   return{threadId:t.id,parentThreadId,...description,observedAtMs,nativeTurnStatus:turn.status,latestItemType:item?.item_type??null};
  };
  const rows=[row(parent,null,parentDescription),...children.map(t=>row(t,parentId,descriptions[t.agent_path]??{name:'Delegated worker',task:'Carry out the work assigned in the current conversation.'}))].filter(Boolean);
  return{schema:'native-codex-worker-metadata.v1',scopeVerified:true,parentThreadId:parentId,rows};
 }finally{for(const d of open.reverse())d.close();}
}
