<script lang="ts">
 import {Plus,X} from '@lucide/svelte';
 import {Dialog} from 'bits-ui';
 import {onMount,tick} from 'svelte';
 import {portalProfile} from '$lib/portal/installation';
 import {type BusinessRequestSession,type BusinessReply} from './businessRequests';
 let {session,onSaved,onFailure,requestIds}:{session:BusinessRequestSession;onSaved:()=>void|Promise<void>;onFailure:(e:unknown)=>void;requestIds:string[]}=$props();
 let open=$state(false),subject=$state(''),request=$state(''),sending=$state(false),checking=$state(false),key=$state(''),reply=$state<BusinessReply|null>(null),error=$state(''),lockedDraft=$state(false),recentSubmit=$state(false);
 let alive=true;const current=()=>alive&&session.isActive();
 let subjectInput=$state<HTMLInputElement>();let startButton=$state<HTMLButtonElement>();
 const labels:Record<BusinessReply['state'],string>={queued:'Request waiting',working:'Request in progress',reply:'Response ready',failed:'Response needs attention',unknown:'What happened needs checking',unconfirmed:'Delivery not confirmed'};
 function requestedAt(value:string){return Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat(portalProfile.locale,{timeZone:portalProfile.timeZone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value)):'time not recorded';}
 function clearDraft(){subject='';request='';open=false;lockedDraft=false;}
 async function begin(){if(sending||!current())return;key='office-new/'+crypto.randomUUID();subject='';request='';error='';lockedDraft=false;open=true;await tick();if(current())subjectInput?.focus();}
 async function cancel(){clearDraft();await tick();if(current())startButton?.focus();}
 async function send(event:SubmitEvent){event.preventDefault();if(!current()||sending||lockedDraft||!subject.trim()||!request.trim())return;sending=true;error='';try{const next=await session.requestBusinessWork(key,{subject:subject.trim(),request:request.trim(),business:'Office request'});if(!current())return;reply=next;recentSubmit=true;lockedDraft=reply.state==='unconfirmed';if(!lockedDraft)clearDraft();await onSaved();}catch(e){if(!current())return;error=e instanceof Error?e.message:'Your request could not be opened.';if(/sign in/i.test(error))clearDraft();onFailure(e);}finally{if(current())sending=false;}}
 async function progress(){if(!current()||!reply||checking)return;checking=true;error='';try{const original=reply.reference;const next=await session.readBusinessReply(original,key);if(!current()||reply?.reference.requestId!==original.requestId)return;reply=next;if(lockedDraft&&reply.state!=='unconfirmed')clearDraft();await onSaved();}catch(e){if(!current())return;error=e instanceof Error?e.message:'The original request could not be checked.';if(/sign in/i.test(error))clearDraft();onFailure(e);}finally{if(current())checking=false;}}
 onMount(()=>{let latest;try{latest=session.latestBusinessWork();}catch(e){error=e instanceof Error?e.message:'The original request needs read-only review.';}if(!current())return;const held=latest;if(held){key=held.key;reply={state:'unconfirmed',text:'Checking the original request does not send it again.',reference:held.reference,identityVerified:!held.legacy};void progress();}if(location.hash==='#new-request')void begin();return()=>{alive=false;subject='';request='';reply=null;};});
</script>
<div class="request-entry">
 <button class="start" bind:this={startButton} onclick={begin} disabled={sending}><Plus size={17} aria-hidden="true"/>{lockedDraft?'Start a different request':'New request'}</button>
 <Dialog.Root bind:open>
  {#if open}<Dialog.Portal>
   <Dialog.Overlay class="request-overlay"/>
   <Dialog.Content class="request-dialog" onOpenAutoFocus={(event)=>{event.preventDefault();subjectInput?.focus();}} onInteractOutside={(event)=>event.preventDefault()} onEscapeKeydown={(event)=>{if(sending)event.preventDefault();}} onCloseAutoFocus={(event)=>{event.preventDefault();if(current())startButton?.focus();}}>
 <form onsubmit={send}>
  <div class="request-heading"><Dialog.Title class="request-title">Ask {portalProfile.assistantName} to do something</Dialog.Title><button type="button" class="quiet close-request" aria-label="Close request" onclick={cancel} disabled={sending}><X size={20} aria-hidden="true"/></button></div>
  <label>Subject<input bind:this={subjectInput} bind:value={subject} maxlength="180" autocomplete="off" required readonly={sending||lockedDraft} /></label>
  <label>What needs to happen?<textarea bind:value={request} maxlength="6000" rows="4" autocomplete="off" spellcheck="false" required readonly={sending||lockedDraft} placeholder="Describe the outcome and any deadline or record to check."></textarea></label>
  <Dialog.Description class="request-qualification">Your normal approval rules still apply to payments, filings, signatures and sharing. Keep tax IDs, bank details and passwords in their secure service.</Dialog.Description>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <div class="buttons"><button type="submit" disabled={sending||!subject.trim()||!request.trim()||lockedDraft}>{sending?'Saving original request…':'Send request'}</button><button type="button" class="quiet" onclick={cancel} disabled={sending}>{lockedDraft?'Close draft':'Cancel'}</button></div>
 </form>
   </Dialog.Content></Dialog.Portal>{/if}
 </Dialog.Root>
 {#if error&&!open}<p class="error" role="alert">{error}</p>{/if}
 {#if reply&&(reply.state!=='reply'||recentSubmit)}<section class="request-progress" aria-label="Most recent request"><h3 role="status">{labels[reply.state]}</h3>{#if reply.identityVerified!==false}<p class="request-time">Requested {requestedAt(reply.reference.createdAt)}</p>{/if}<p>{reply.state==='reply'?'A response is ready. Check the actual work before marking it done.':reply.text}</p><div class="buttons"><button class="quiet" onclick={progress} disabled={checking||sending}>{checking?'Reading original progress…':'Read original progress'}</button>{#if requestIds.includes(reply.reference.requestId)}<a href={`/work?view=requests&item=${encodeURIComponent('request/'+reply.reference.requestId)}#record-details`}>Open original request →</a>{/if}</div></section>{/if}
</div>
<style>
 :global(html:has(.request-dialog)){scrollbar-gutter:stable}
 :global(body:has(.request-dialog)){padding-right:0!important}
 :global(.request-overlay){position:fixed;inset:0;z-index:80;background:#0008;backdrop-filter:blur(2px)}
 :global(.request-dialog){position:fixed;z-index:81;top:calc((100dvh - var(--utility-keyboard-inset,0px))/2);left:50%;transform:translate(-50%,-50%);width:min(40rem,calc(100% - 1.5rem));max-height:calc(100dvh - 2rem - var(--utility-keyboard-inset,0px));overflow:auto;overscroll-behavior:contain;box-sizing:border-box;border:1px solid var(--border);border-radius:1rem;background:var(--surface);color:var(--text);box-shadow:0 20px 70px #0005}
 :global(.request-dialog) form{max-width:none;margin:0;border:0;padding:1rem;box-sizing:border-box}
 .request-heading{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
 :global(.request-title){font-size:1.1rem;line-height:1.4;margin:0;overflow-wrap:anywhere}
 .close-request{flex:0 0 44px;width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;background:transparent}
 :global(.request-qualification){font-size:.875rem;line-height:1.55;color:var(--muted);margin:.75rem 0 1rem}

 .request-entry{margin:.7rem 0;scroll-margin-top:1rem}.start,button{font:inherit;min-height:44px;border:1px solid var(--border);border-radius:.4rem;padding:.5rem .8rem;background:var(--accent);color:var(--on-accent);cursor:pointer}.start,.quiet{background:var(--surface);color:var(--text)}button:disabled{opacity:.65;cursor:wait}form{padding:.9rem;margin:.5rem 0;border:1px solid var(--border);border-radius:.5rem;background:var(--surface);max-width:48rem}h3{font-size:1rem;margin:.2rem 0 .6rem}label{display:grid;gap:.3rem;font-size:.95rem;margin:.7rem 0;color:var(--muted)}input,textarea{font:inherit;font-size:1rem;width:100%;box-sizing:border-box;min-width:0;min-height:44px;border:1px solid var(--border);border-radius:.4rem;padding:.6rem;background:var(--input);color:var(--text)}textarea{resize:vertical}.request-progress p{font-size:.95rem;line-height:1.6;color:var(--muted)}.buttons{display:flex;align-items:center;gap:.7rem;flex-wrap:wrap}.buttons a{color:var(--accent);font-size:.82rem;min-height:44px;display:inline-flex;align-items:center}.request-progress{padding:.7rem .8rem;border-left:3px solid var(--accent);background:var(--surface-alt);max-width:48rem;margin:.7rem 0}.request-progress h3{font-size:.9rem}.request-progress .request-time{font-size:.75rem;margin:.2rem 0;color:var(--muted)}.error{color:var(--text);font-size:.95rem;border-left:3px solid var(--accent);padding:.6rem}:is(button,input,textarea,a):focus-visible{outline:2px solid var(--focus);outline-offset:3px}
</style>
