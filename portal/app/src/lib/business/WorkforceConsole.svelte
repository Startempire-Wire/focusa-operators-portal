<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import {Dialog} from 'bits-ui';
 import {getContext,onMount} from 'svelte';
 import {page} from '$app/stores';
 import {goto} from '$app/navigation';
 import {Plus,Play,RefreshCw,Square,X,Cpu,MemoryStick,Bot,HardDrive} from '@lucide/svelte';
 import {assertWorkforceResult} from '../../../../shared/workforce-contract.mjs';
 import {createBrowserPortalControls} from '../../../../shared/portal-agent-controls.mjs';
 import BotWorkspace from './BotWorkspace.svelte';
 import {BOT_WORKSPACE_NAV,botWorkspaceHref,type BotWorkspaceNavPort} from './bot-workspace-nav';
 let {activity=null,mode='workspace'}=$props<{activity?:any;mode?:'workspace'|'summary'}>();
 const workerNav=getContext<BotWorkspaceNavPort|undefined>(BOT_WORKSPACE_NAV);
 let resources=$state<any>(null),catalog=$state<any>(null),assignments=$state<any[]>([]);
 let open=$state(false),templateId=$state(''),contextId=$state(''),task=$state(''),desiredOutcome=$state(''),acceptance=$state(''),sourceNotes=$state('');
 let busy=$state(false),message=$state(''),uncertain=$state<string|null>(null),scope=$state<string|null>(null),diagnosticReport=$state<any>(null);
 let pendingDirections=$state<Record<string,{id:string;requestId:string;originActor?:string}>>({});
 let disposed=false,reading=false,readingSelected=false,scopeEpoch=0;
 let assignQueryConsumed=$state(false);
 const currentScope=(epoch:number)=>!disposed&&epoch===scopeEpoch;
 const templates=$derived((catalog?.templates??[]).filter((t:any)=>!t.legacy));
 const template=$derived(templates.find((t:any)=>t.id===templateId));
 const contexts=$derived((catalog?.contexts??[]).filter((c:any)=>!template?.contextRequired||template.contextKinds?.includes(c.kind)));
 const businessContext=$derived(contexts.find((c:any)=>c.id===contextId));
 const assignmentId=(a:any)=>a.publicRef??a.workspaceId??((a.originActor??'self')+':'+a.requestId);
 const rawBotEntries=$derived(catalog?.workspaces??[
  ...assignments.map((a:any)=>({id:assignmentId(a),name:a.name??catalog?.templates?.find((t:any)=>t.id===a.templateId)?.name??'Assigned bot',status:a.state,task:a.task,profileName:a.workspace?.template?.name??a.packetSummary?.role,businessLabel:a.workspace?.context?.name??a.context?.businessLabel??a.businessLabel,assignment:a,targets:a.workspace?.targets??a.targets??[]})),
  ...(activity?.workers??[]).filter((w:any)=>w.kind==='automation-worker').map((w:any)=>({...w,id:'activity:'+w.id}))
 ]);
 const botEntries=$derived(rawBotEntries.map((bot:any)=>{const item=assignments.find(a=>assignmentId(a)===bot.id||bot.assignment&&assignmentId(a)===assignmentId(bot.assignment));return item?{...bot,name:item.name??bot.name,status:item.state,task:item.task,assignment:item,targets:item.workspace?.targets??item.targets??bot.targets??[],workDescription:item.workspace?.workDescription??item.workDescription??bot.workDescription}:bot;}));
 const selectedBotId=$derived($page.url.searchParams.get('bot')??botEntries.find((b:any)=>b.status==='running')?.id??botEntries[0]?.id);
 const selectedBot=$derived(botEntries.find((b:any)=>b.id===selectedBotId));
 const selectedAssignment=$derived(selectedBot?.assignment??null);
 const selectedView=$derived(selectedAssignment?{...selectedAssignment,workspace:{...selectedAssignment.workspace,...diagnosticReport?{diagnostics:diagnosticReport}:{}}}:null);
 const selectedSteerPending=$derived(!!(selectedAssignment&&pendingDirections[assignmentId(selectedAssignment)]));
 const client=()=>createBrowserPortalControls({origin:location.origin,installationId:catalog?.installationId??null,actorScope:scope,storage:null});
 const percent=(used:number|null,total:number|null)=>typeof used==='number'&&typeof total==='number'&&total>0?Math.min(100,Math.max(0,used/total*100)):null;
 const cpuUsage=$derived(resources?.cpu?.usagePercent??null),memoryUsage=$derived(percent(resources?.memory?.usedBytes,resources?.memory?.totalBytes)),diskUsage=$derived(percent(resources?.disk?.usedBytes,resources?.disk?.totalBytes));
 const memoryLabel=$derived(resources?.memory?.availableBytes!=null?(resources.memory.availableBytes/1073741824).toFixed(1)+' GB free':'Not measured');
 const canLaunch=$derived(resources?.admission?.allowed===true);
 $effect(()=>{selectedBotId;diagnosticReport=null;});
 $effect(()=>{if(catalog&&scope)workerNav?.publish({scope,bots:botEntries.map((b:any)=>({id:b.id,name:b.name,status:b.status,task:b.task,profileName:b.profileName,businessLabel:b.businessLabel})),canAdd:catalog.canAssign===true&&templates.length>0});});
 $effect(()=>{if(template?.contextRequired&&!contexts.some((c:any)=>c.id===contextId))contextId=contexts[0]?.id??'';});
 $effect(()=>{
  const requested=$page.url.searchParams.get('assign')==='1';
  if(!requested){assignQueryConsumed=false;return;}
  if(!catalog?.canAssign||!templates.length||assignQueryConsumed)return;
  assignQueryConsumed=true;open=true;consumeAssignmentRoute();
 });
 function consumeAssignmentRoute(){const next=new URL($page.url);next.searchParams.delete('assign');void goto(next.pathname+next.search+next.hash,{replaceState:true,noScroll:true,keepFocus:true}).catch(()=>{});}
 function clearScopeView(){scopeEpoch+=1;workerNav?.clear(scope??undefined);assignments=[];resources=null;task='';desiredOutcome='';acceptance='';sourceNotes='';contextId='';templateId='';uncertain=null;pendingDirections={};diagnosticReport=null;message='';open=false;busy=false;readingSelected=false;assignQueryConsumed=$page.url.searchParams.get('assign')==='1';if(assignQueryConsumed)consumeAssignmentRoute();}
 function restoreFocus(event:Event){event.preventDefault();(document.querySelector('.workforce-console .launch-trigger') as HTMLButtonElement|null)?.focus();}
 function updateAssignment(item:any){const key=assignmentId(item);assignments=assignments.some(a=>assignmentId(a)===key)?assignments.map(a=>assignmentId(a)===key?item:a):[item,...assignments];const held=pendingDirections[key];if(held&&item.workspace?.controlReceipts?.some((r:any)=>r.controlRequestId===held.id&&['accepted','queued','handled','applied','rejected'].includes(r.state))){const next={...pendingDirections};delete next[key];pendingDirections=next;sessionStorage.removeItem('workforce-direction:'+scope+':'+key);}}
 function restoreDirections(){for(const item of assignments){const key=assignmentId(item),raw=sessionStorage.getItem('workforce-direction:'+scope+':'+key);if(raw&&/^[-A-Za-z0-9@._+]{8,160}$/.test(raw))pendingDirections={...pendingDirections,[key]:{id:raw,requestId:item.requestId,originActor:item.originActor}};}}
 async function read(){
  if(reading||disposed)return;reading=true;
  try{
   const response=await client().execute('workforce.catalog.read',{}),value=response.result as any;if(disposed)return;
   if(scope&&scope!==value.saveScope)clearScopeView();
   scope=value.saveScope;catalog=value;assignments=value.assignments??[];restoreDirections();
   const choices=value.templates.filter((t:any)=>!t.legacy);if(!choices.some((t:any)=>t.id===templateId))templateId=choices[0]?.id??'';
   const held=sessionStorage.getItem('workforce-pending:'+scope);if(held)uncertain=held;
   try{const response=await client().execute('workforce.resources.read',{}),value=response.result as any;if(!disposed&&value.saveScope===scope)resources=value.resources;}catch{if(!disposed)resources=null;}
  }catch{if(!disposed){workerNav?.clear(scope??undefined);catalog=null;resources=null;}}
  finally{reading=false;}
 }
 async function check(requestId:string,originActor?:string){
  const epoch=scopeEpoch;busy=true;
  try{const response=await client().execute('workforce.assignment.read',{requestId,...originActor?{originActor}:{}}),value=response.result as any;if(!currentScope(epoch)||value.saveScope!==scope)return;
   if(value.kind==='not-found'){const held=sessionStorage.getItem('workforce-pending:'+scope);if(held===requestId){uncertain=requestId;message='The original request is not visible yet. Its start remains unconfirmed; no replacement has been started.';}else{message='No saved assignment matched that reference. This check did not start or replace a worker.';}return;}
   updateAssignment(value.assignment);uncertain=null;sessionStorage.removeItem('workforce-pending:'+scope);message='Worker status updated.';
  }catch{if(currentScope(epoch)){uncertain=requestId;message='This worker’s status still needs checking. No replacement has been started.';}}
  finally{if(currentScope(epoch))busy=false;}
 }
 async function refreshSelected(quiet=true){
  const item=selectedAssignment,epoch=scopeEpoch;if(!item||readingSelected||disposed)return;readingSelected=true;
  try{const response=await client().execute('workforce.assignment.read',{requestId:item.requestId,...item.originActor?{originActor:item.originActor}:{}}),value=response.result as any;if(currentScope(epoch)&&value.saveScope===scope&&value.kind==='assignment')updateAssignment(value.assignment);}
  catch{if(!quiet&&currentScope(epoch))message='The worker could not be checked. No replacement was started.';}
  finally{if(currentScope(epoch))readingSelected=false;}
 }
 async function launch(event:SubmitEvent){
  event.preventDefault();if(busy||uncertain||!task.trim()||!template||!canLaunch||template.contextRequired&&!contextId)return;
  const criteria=acceptance.split('\n').map(s=>s.trim()).filter(Boolean);if(criteria.length>8||criteria.some(s=>s.length>500)){message='Use up to eight acceptance checks, each under 500 characters.';return;}
  const epoch=scopeEpoch,requestId=crypto.randomUUID();try{sessionStorage.setItem('workforce-pending:'+scope,requestId);}catch{message='The original request could not be kept in this browser. Nothing was started.';return;}
  busy=true;message='Starting the assigned worker…';
  try{const response=await client().execute('workforce.assign',{requestId,templateId,...template.contextRequired?{contextId}:{},task:task.trim(),...desiredOutcome.trim()||acceptance.trim()||sourceNotes.trim()?{assignment:{desiredOutcome:desiredOutcome.trim()||task.trim().slice(0,1000),acceptanceCriteria:criteria.length?criteria:[desiredOutcome.trim()||'Deliver the requested result and identify missing evidence.'],sourceNotes:sourceNotes.trim()}}:{}}),value=response.result as any;if(!currentScope(epoch)||value.saveScope!==scope)return;
   if(response.state==='not-started'||value.kind==='admission-denied'){uncertain=null;sessionStorage.removeItem('workforce-pending:'+scope);resources=value.resources??resources;message=value.reason;open=true;return;}
   const item=value.assignment;updateAssignment(item);sessionStorage.removeItem('workforce-pending:'+scope);task='';desiredOutcome='';acceptance='';sourceNotes='';open=false;message='Assignment saved. Its current status is shown below.';void goto(botWorkspaceHref(assignmentId(item)),{noScroll:true,keepFocus:true});window.dispatchEvent(new Event('portal:live-update'));
  }catch{if(currentScope(epoch)){uncertain=requestId;message='The start has not been confirmed. Check the original request before trying again.';}}
  finally{if(currentScope(epoch))busy=false;}
 }
 async function cancel(requestId:string,originActor?:string){const epoch=scopeEpoch;busy=true;try{await client().execute('workforce.cancel',{requestId,...originActor?{originActor}:{}});if(currentScope(epoch))await check(requestId,originActor);}catch{if(currentScope(epoch)){uncertain=requestId;message='The stop has not been confirmed. Check the same worker again.';}}finally{if(currentScope(epoch))busy=false;}}
 async function steerSelected(text:string){
  const item=selectedAssignment,epoch=scopeEpoch;if(!item||busy||pendingDirections[assignmentId(item)])return false;
  const key=assignmentId(item),controlRequestId=crypto.randomUUID(),target={requestId:item.requestId,...item.originActor?{originActor:item.originActor}:{}};
  try{sessionStorage.setItem('workforce-direction:'+scope+':'+key,controlRequestId);}catch{message='The original direction could not be kept. Nothing was sent.';return false;}
  pendingDirections={...pendingDirections,[key]:{id:controlRequestId,...target}};busy=true;
  try{const response=await client().execute('workforce.steer',{...target,controlRequestId,text}),value=response.result as any;if(!currentScope(epoch)||value.saveScope!==scope)return false;
   if(value.assignment)updateAssignment(value.assignment);const receipt=value.controlReceipt??value.assignment?.workspace?.controlReceipts?.find((r:any)=>r.controlRequestId===controlRequestId);
   if(receipt&&['accepted','queued','handled','applied','rejected'].includes(receipt.state)){const next={...pendingDirections};delete next[key];pendingDirections=next;sessionStorage.removeItem('workforce-direction:'+scope+':'+key);if(receipt.state==='rejected'){message=receipt.reason??'The direction was not accepted.';return false;}message=receipt.state==='queued'?'Direction queued for '+(item.name??'the selected worker')+'. It has not been reported applied yet.':'Direction accepted for '+(item.name??'the selected worker')+'.';return true;}
   message='That direction still needs checking. It has not been sent again.';return false;
  }catch{if(currentScope(epoch))message='The direction is not confirmed. Check the same worker before sending another.';return false;}
  finally{if(currentScope(epoch))busy=false;}
 }
 async function diagnoseSelected(){if(busy)return;busy=true;const item=selectedAssignment,expectedScope=scope,expectedBot=selectedBotId,epoch=scopeEpoch;try{const response=await client().execute('workforce.diagnostics.read',item?{requestId:item.requestId,...item.originActor?{originActor:item.originActor}:{}}:{}),value=response.result as any;if(currentScope(epoch)&&scope===expectedScope&&selectedBotId===expectedBot){diagnosticReport=value.diagnostics;message=diagnosticReport?.coverage?.workerVerified?'The worker’s check report is available.':'Work setup was checked. Worker-specific findings remain clearly marked below.';}}catch{if(currentScope(epoch))message='The worker could not be checked. This is not a healthy result.';}finally{if(currentScope(epoch))busy=false;}}
 onMount(()=>{
  disposed=false;void read();
  const capacity=(event:Event)=>{if(disposed||!catalog)return;try{const value=assertWorkforceResult((event as CustomEvent).detail,catalog.installationId);if(value.kind==='resources'&&value.saveScope===scope&&Date.parse(value.resources.checkedAt)<=Date.now()+60000&&(!resources||Date.parse(value.resources.checkedAt)>=Date.parse(resources.checkedAt)))resources=value.resources;if(mode==='workspace'&&!document.hidden&&!busy)void refreshSelected();}catch{}};
  const update=()=>{if(!document.hidden&&!busy)void read();};window.addEventListener('portal:workforce-capacity',capacity);window.addEventListener('portal:live-update',update);window.addEventListener('portal:workforce-refresh',update);
  return()=>{disposed=true;window.removeEventListener('portal:workforce-capacity',capacity);window.removeEventListener('portal:live-update',update);window.removeEventListener('portal:workforce-refresh',update);};
 });
</script>

{#if catalog&&(templates.length||botEntries.length||assignments.length)}
<section class="workforce-console" aria-label="Workforce controls">
 <div class="capacity-toolbar">
 <div class="resource-meters" aria-label="Current server capacity">
 <div class="resource"><span><Cpu size={14}/><span class="resource-label">CPU</span> <b>{cpuUsage===null?'—':Math.round(cpuUsage)+'%'}</b></span><meter min="0" max="100" value={cpuUsage??0} aria-label={cpuUsage===null?'CPU usage not measured':'CPU usage '+Math.round(cpuUsage)+' percent'}></meter></div>
 <div class="resource"><span><MemoryStick size={14}/><span class="resource-label">Memory</span> <b>{memoryUsage===null?'—':Math.round(memoryUsage)+'%'}</b></span><meter min="0" max="100" value={memoryUsage??0} aria-label={'Memory usage. '+memoryLabel}></meter></div>
 <div class="resource"><span><HardDrive size={14}/><span class="resource-label">Storage</span> <b>{diskUsage===null?'—':Math.round(diskUsage)+'%'}</b></span><meter min="0" max="100" value={diskUsage??0} aria-label={diskUsage===null?'Storage not measured':'Storage usage '+Math.round(diskUsage)+' percent'}></meter></div>
 <div class="resource"><span><Bot size={14}/><span class="resource-label">Slots</span> <b>{resources?.workers?.active!=null&&resources.workers.limit!=null?resources.workers.active+'/'+resources.workers.limit:'—'}</b></span><meter min="0" max={resources?.workers?.limit??1} value={resources?.workers?.active??0} aria-label="Active bounded worker slots"></meter></div>
 </div>
 {#if catalog.canAssign&&templates.length}<button class="launch-trigger quiet" aria-label="Add a worker" onclick={()=>open=true} aria-haspopup="dialog"><span class="add-bot"><Bot size={19}/><Plus size={10}/></span><span class="worker-button-label">Worker</span></button>{/if}
 </div>
 {#if resources}<p class="capacity-note">{memoryLabel}<span>·</span>{resources.admission.allowed?'Capacity available':resources.admission.reason}<time datetime={resources.checkedAt}>Updated {new Intl.DateTimeFormat(portalProfile.locale,{timeZone:portalProfile.timeZone,hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(resources.checkedAt))}</time></p>{:else}<p class="capacity-note">Checking capacity before a new assignment.</p>{/if}
 {#if mode==='workspace'&&selectedBot}{#key selectedBot.id}<BotWorkspace bot={selectedBot} assignment={selectedView} diagnosticsReport={diagnosticReport} busy={busy} steerPending={selectedSteerPending} onRefresh={selectedAssignment?()=>void refreshSelected(false):()=>window.dispatchEvent(new Event('portal:live-update'))} onStop={selectedAssignment?()=>void cancel(selectedAssignment.requestId,selectedAssignment.originActor):undefined} onSteer={selectedAssignment?steerSelected:undefined} onDiagnostics={diagnoseSelected}/>{/key}{/if}
 <Dialog.Root bind:open><Dialog.Portal><Dialog.Overlay class="worker-modal-overlay"/><Dialog.Content class="worker-modal" onCloseAutoFocus={restoreFocus}><div class="modal-heading"><div><Dialog.Title>Assign a worker</Dialog.Title><Dialog.Description>Choose an available template and define the result you need.</Dialog.Description></div><Dialog.Close class="worker-modal-close" aria-label="Close assignment"><X size={19}/></Dialog.Close></div>
 {#if catalog.canAssign&&templates.length}<form onsubmit={launch}>
 {#if template?.contextRequired}<label>Business context<select bind:value={contextId} disabled={busy} required>{#each contexts as context}<option value={context.id}>{context.name}</option>{/each}</select></label>{#if businessContext}<p class="context-source">{businessContext.summary}<br/><span>{businessContext.sourceLabel}{businessContext.state==='stale'?' · Saved information; current details need checking.':''}</span></p>{/if}{/if}
 <label>Workforce template<select bind:value={templateId} disabled={busy}>{#each templates as profile}<option value={profile.id}>{profile.name}</option>{/each}</select></label>
 {#if template?.responsibilities}<div class="role-purpose"><strong>{template.name}</strong><p>{template.output}</p></div>{/if}
 {#if template}<details class="template-scope"><summary>Tools &amp; limits</summary><strong>{template.name}</strong><p>{template.description}</p>{#if template.responsibilities}<ul>{#each template.responsibilities as responsibility}<li>{responsibility}</li>{/each}</ul>{/if}{#if template.requiredInputs}<p>Needs: {template.requiredInputs.join(' · ')}</p>{/if}<p>Limits: {typeof template.limits==='string'?template.limits:Array.isArray(template.limits)?template.limits.join(' · '):'Only the tools and time approved for this template.'}</p><p>{template.boundary}</p>{#if template.lineage}<p>{typeof template.lineage==='string'?template.lineage:'From the Sovereign workforce catalogue'}</p>{/if}</details>{/if}
 <label>Task<textarea bind:value={task} maxlength="6000" rows="4" required placeholder="Describe the result you need and the records the worker should use." disabled={busy}></textarea></label>
 <div class="assignment-details"><label>Desired result<textarea bind:value={desiredOutcome} maxlength="1000" rows="2" placeholder="What should the worker deliver?" disabled={busy}></textarea></label><label>Done when<textarea bind:value={acceptance} maxlength="4000" rows="2" placeholder="One acceptance criterion per line, up to eight." disabled={busy}></textarea></label></div>
 <label>Source notes<textarea bind:value={sourceNotes} maxlength="4000" rows="2" placeholder="Which approved records matter? Names and context, not passwords." disabled={busy}></textarea></label>
 <div class="form-actions"><button type="submit" disabled={busy||!!uncertain||!task.trim()||!canLaunch||!!template?.contextRequired&&!contextId}><Play size={18}/> Start worker</button><button type="button" class="quiet" onclick={()=>open=false}>Cancel</button></div>
 {#if !canLaunch}<p class="capacity-note" role="status">{resources?.admission?.reason??'Capacity must be checked before starting.'}</p>{/if}
 {#if message}<p class="assignment-status" role="status">{message}</p>{/if}
 {#if uncertain}<button type="button" class="quiet" disabled={busy} onclick={()=>check(uncertain!)}><RefreshCw size={18}/> Check original assignment</button>{/if}
 </form>{/if}
 </Dialog.Content></Dialog.Portal></Dialog.Root>
 {#if message&&!open}<p class="assignment-status" role="status">{message}</p>{/if}
 {#if uncertain&&!open}<button class="quiet" disabled={busy} onclick={()=>check(uncertain!)}><RefreshCw size={18}/> Check original assignment</button>{/if}
 {#if assignments.length}<details class="assignment-history"><summary>Assignments &amp; results <span>{assignments.length}</span></summary><div class="assignments">{#each assignments as assignment ((assignment.originActor??'self')+':'+assignment.requestId)}<article><div class="assignment-heading"><h3><Bot size={17}/>{catalog.templates.find((t:any)=>t.id===assignment.templateId)?.name??'Assigned worker'}</h3><span>{assignment.state?.replaceAll('_',' ').replaceAll('-',' ')}</span></div><p>{assignment.task}</p>{#if assignment.originActor==='main'}<small class="origin-label">Assigned by your agent</small>{/if}{#if assignment.result}<details><summary>Worker result</summary><pre>{typeof assignment.result==='string'?assignment.result:JSON.stringify(assignment.result,null,2)}</pre></details>{/if}<div class="assignment-actions"><button class="quiet" disabled={busy} onclick={()=>check(assignment.requestId,assignment.originActor)}><RefreshCw size={16}/> Check status</button>{#if assignment.workspace?.controls?.canCancel===true}<button class="quiet" disabled={busy} onclick={()=>cancel(assignment.requestId,assignment.originActor)}><Square size={16}/> Stop worker</button>{/if}</div></article>{/each}</div></details>{/if}
</section>
{/if}
<style>
.workforce-console{margin:.75rem 0;min-width:0}button{display:inline-flex;align-items:center;justify-content:center;gap:.4rem;min-height:44px;padding:.55rem .8rem;font:inherit;font-size:.85rem;background:var(--accent);color:var(--on-accent);border:1px solid var(--border);border-radius:.5rem;cursor:pointer}.quiet{background:var(--surface);color:var(--accent)}button:disabled{opacity:.6;cursor:default}form{display:grid;gap:.8rem;margin-top:.8rem}label{display:grid;gap:.4rem;font-size:.85rem}select,textarea{font:inherit;font-size:16px;min-height:44px;width:100%;box-sizing:border-box;border:1px solid var(--border);border-radius:.5rem;background:var(--input);color:var(--text);padding:.7rem;min-width:0}textarea{resize:vertical}.template-scope{border-left:2px solid var(--accent);padding:.6rem .8rem;background:var(--surface-alt);font-size:.83rem;line-height:1.55}.template-scope p{margin:.4rem 0}.assignment-status{font-size:.85rem;line-height:1.6}.assignments{display:grid;gap:.7rem;margin-top:1rem}.assignments article{padding:.9rem;border:1px solid var(--border);border-radius:.6rem;min-width:0}.assignment-heading{display:flex;justify-content:space-between;align-items:center;gap:.7rem;flex-wrap:wrap}.assignment-heading h3{font-size:.95rem;margin:0}.assignment-heading span{font-size:.75rem;color:var(--accent)}article p{font-size:.85rem;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.assignment-actions{display:flex;gap:.6rem;flex-wrap:wrap}summary{min-height:44px;align-content:center;cursor:pointer;font-size:.85rem}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem;line-height:1.6}:is(button,select,textarea,summary):focus-visible{outline:2px solid var(--focus);outline-offset:3px}
.capacity-toolbar{display:flex;gap:.8rem;align-items:center;padding:.7rem .8rem;border:1px solid var(--border);border-radius:.65rem;background:var(--surface)}.resource-meters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;flex:1;min-width:0}.resource{min-width:0}.resource>span{display:flex;align-items:center;gap:.3rem;font-size:.71rem;color:var(--muted);white-space:nowrap}.resource b{margin-left:auto;flex:none;font-weight:650;color:var(--text);white-space:nowrap!important;word-break:normal;overflow-wrap:normal}.resource meter{display:block;width:100%;height:5px;margin-top:.35rem;appearance:none;border:0;background:var(--surface-alt);border-radius:5px;overflow:hidden}.resource meter::-webkit-meter-bar{background:var(--surface-alt);border:0;border-radius:5px}.resource meter::-webkit-meter-optimum-value{background:var(--accent);border-radius:5px}.resource meter::-moz-meter-bar{background:var(--accent);border-radius:5px}.capacity-note{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;color:var(--muted);font-size:.68rem;line-height:1.5;margin:.4rem .2rem}.capacity-note time{margin-left:auto;font-variant-numeric:tabular-nums}.launch-trigger{flex:none;padding:.4rem .6rem;font-size:.78rem}.launch-trigger :global(svg){flex:none}:global(.worker-modal-overlay){position:fixed;inset:0;z-index:80;background:rgb(10 25 28/.4);backdrop-filter:blur(3px)}:global(.worker-modal){position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:81;width:min(92vw,42rem);max-height:88dvh;overflow-y:auto;box-sizing:border-box;padding:1.2rem;border:1px solid var(--border);border-radius:1rem;background:var(--surface);color:var(--text);box-shadow:0 20px 70px rgb(0 0 0/.16)}.modal-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:.8rem}.modal-heading :global(h2){font-size:1.15rem;margin:0}.modal-heading :global(p){font-size:.83rem;line-height:1.5;color:var(--muted);margin:.4rem 0}:global(.worker-modal-close){display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;min-height:44px;border:1px solid var(--border);background:var(--surface);color:var(--muted);border-radius:.5rem;cursor:pointer}@media(max-width:600px){.resource-meters{grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem}.resource-label{display:none}.launch-trigger{width:44px;min-width:44px;padding:.3rem}.worker-button-label{display:none}.capacity-toolbar{gap:.75rem}.capacity-note time{margin-left:0}.resource>span{font-size:.68rem}:global(.worker-modal){width:calc(100vw - 1.2rem);padding:1rem;max-height:calc(100dvh - 2rem);border-radius:.8rem}}
.assignment-details{display:grid;grid-template-columns:1fr 1fr;gap:.8rem}.form-actions{display:flex;gap:.6rem;align-items:center;position:sticky;bottom:-1.2rem;padding:.8rem 0;background:var(--surface);border-top:1px solid var(--border)}.template-scope summary{font-weight:600;min-height:32px}.template-scope strong{display:block;margin-top:.4rem}@media(max-width:600px){.assignment-details{grid-template-columns:1fr}}
.origin-label{display:block;color:var(--muted);font-size:.7rem;margin:.3rem 0}
.add-bot{position:relative;display:inline-flex;flex:none}.add-bot :global(svg:last-child){position:absolute;right:-4px;bottom:-3px;background:var(--surface);border-radius:50%;color:var(--accent)}.resource>span :global(svg){width:14px;height:14px;flex:none}.assignment-heading h3{display:flex;align-items:center;gap:.4rem}.assignment-heading h3 :global(svg){flex:none;color:var(--accent)}
.assignment-history{margin-top:.5rem;border-top:1px solid var(--border)}.assignment-history>summary{display:flex;align-items:center;gap:.5rem;min-height:40px;color:var(--accent);font-weight:600;font-size:.78rem}.assignment-history>summary::before{content:"▸"}.assignment-history[open]>summary::before{content:"▾"}.assignment-history>summary span{font-size:.7rem;font-weight:500;color:var(--muted)}
.context-source{margin:0;color:var(--muted);font-size:.76rem;line-height:1.5}.context-source span{font-size:.7rem}.role-purpose{font-size:.8rem;line-height:1.5;border-left:2px solid var(--accent);padding:.4rem .65rem}.role-purpose p{margin:.25rem 0;color:var(--muted)}.template-scope ul{padding-left:1.1rem}
</style>
