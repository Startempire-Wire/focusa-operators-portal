<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
  import { onMount } from 'svelte';
  type Session = { sessionId:string; host:string; available:boolean; activity?:string; observedAt?:string };
  type Receipt = {sessionId:string;requestId:string;state:string;digest?:string;replyText?:string;verifiedReply?:boolean};
  const prefix='portal-private-team-reference/';
  let references=$state<Receipt[]>([]);
  function restoreReferences(){
    const list:Receipt[]=[],id=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith(prefix))continue;try{const raw=localStorage.getItem(k);if(!raw||raw.length>1500)continue;const x=JSON.parse(raw);if(id.test(x.sessionId)&&id.test(x.requestId)&&['queued','delivered','completed','unknown','not_sent'].includes(x.state)&&k===prefix+x.sessionId+'/'+x.requestId)list.push(x)}catch{}}
    references=list;
  }
  function clearFinished(){for(const r of references)if(['completed','not_sent'].includes(r.state))localStorage.removeItem(prefix+r.sessionId+'/'+r.requestId);restoreReferences()}
  let sessions= $state<Session[]>([]), selected=$state(''), text=$state(''), busy=$state(false), notice=$state(''), saved=$state<Receipt|null>(null), reply=$state('');
  const unfinished=$derived(saved!==null&&saved.state!=='completed'&&saved.state!=='not_sent');
  function remember(r:Receipt){
    // Correlation metadata only; no message text, answers or credentials.
    const metadata={sessionId:r.sessionId,requestId:r.requestId,state:r.state,...(r.digest?{digest:r.digest}:{})};
    const key=prefix+r.sessionId+'/'+r.requestId;
    restoreReferences();if(references.length>=64&&!localStorage.getItem(key))throw Error('reference_capacity');
    localStorage.setItem(key,JSON.stringify(metadata));restoreReferences();saved=r;
  }
  async function refresh(){
    busy=true;notice='';
    try{const r=await fetch('/api/chat/team/sessions',{cache:'no-store'});if(!r.ok)throw Error();const x=await r.json();sessions=x.sessions??[];if(!selected&&sessions.length)selected=sessions[0].sessionId}
    catch{notice='The team connection could not be checked just now.'}finally{busy=false}
  }
  async function reconcile(){
    if(!saved)return;busy=true;reply='';
    try{const r=await fetch(`/api/chat/team/sessions/${encodeURIComponent(saved.sessionId)}/receipts/${encodeURIComponent(saved.requestId)}`,{cache:'no-store'});if(!r.ok)throw Error();const x=await r.json();remember(x);if(x.verifiedReply&&typeof x.replyText==='string')reply=x.replyText;notice=x.state==='completed'?'A response was recorded. This does not by itself confirm a business outcome.':'The original request is still being checked. It has not been resent.'}
    catch{notice='The original request could not be confirmed. Keep its reference; do not resend.'}finally{busy=false}
  }
  async function send(){
    if(busy||unfinished||!selected||!text.trim())return;
    const requestId=crypto.randomUUID();
    try{remember({sessionId:selected,requestId,state:'unknown'})}catch{notice='Your browser could not save the request reference. Nothing was sent.';return}
    busy=true;notice='';reply='';
    try{
      const r=await fetch(`/api/chat/team/sessions/${encodeURIComponent(selected)}/messages`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,text:text.trim()})});const x=await r.json();
      if(!r.ok){if(x.transmitted===false||[400,401,403,404,415,413].includes(r.status))remember({sessionId:selected,requestId,state:'not_sent'});throw Error()}
      remember(x);if(x.verifiedReply&&typeof x.replyText==='string')reply=x.replyText;
      text='';notice=x.state==='unknown'?"Delivery hasn't been confirmed. Check this request rather than sending it again.":'The request was accepted. Check its response without resending.';
    }catch{notice=saved?.state==='not_sent'?'The request was not sent. Check the connection and scope before trying again.':'Delivery has not been confirmed. Check this original request; do not resend.'}finally{busy=false}
  }
  onMount(()=>{try{restoreReferences();saved=references.find(r=>!['completed','not_sent'].includes(r.state))??references.at(-1)??null;if(saved)selected=saved.sessionId}catch{}void refresh()});
</script>
<svelte:head><title>Private team controls · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="robots" content="noindex,nofollow" /></svelte:head>
<section class="team">
  <header><div><p class="eyebrow">Private operator workspace</p><h1>Team correspondence</h1><p>Send a scoped request to an existing connected colleague. No new agent is launched.</p></div><button onclick={refresh} disabled={busy}>Refresh connections</button></header>
  {#if notice}<p class="notice" role="status">{notice}</p>{/if}
  <div class="card">
    <h2>Connected sessions</h2>
    {#if sessions.length===0}<p>No sessions are connected here yet.</p>{/if}
    {#each sessions as session}<div class="source"><strong>{session.host}</strong><span>{session.available?(session.activity==='running'?'Working':'Ready'):'Connection unavailable'}</span><code>{session.sessionId}</code>{#if session.observedAt}<small>Observed {new Date(session.observedAt).toLocaleString()}</small>{/if}</div>{/each}
  </div>
  <form class="card" onsubmit={(e)=>{e.preventDefault();void send()}}>
    <h2>Scoped request</h2><label for="team-source">Existing session</label>
    <select id="team-source" bind:value={selected} disabled={busy||unfinished}><option value="">Choose a connected session</option>{#each sessions as session}<option value={session.sessionId} disabled={!session.available}>{session.host} · {session.sessionId.slice(0,8)}</option>{/each}</select>
    <label for="team-message">Outcome, boundaries and files the colleague may work on</label><textarea id="team-message" bind:value={text} maxlength={4096} rows="6" disabled={busy||unfinished}></textarea>
    <p>Replies are bounded correspondence—not raw prompts, logs or credentials. A received reply is not proof that the business work is complete.</p>
    <button type="submit" disabled={busy||unfinished||!text.trim()||!sessions.some(s=>s.sessionId===selected&&s.available)}>Send scoped request</button>
  </form>
  {#if references.length>1}<section class="card"><h2>Saved references</h2><p>Unconfirmed requests are retained separately, including requests from other tabs.</p>{#each references as reference}<button disabled={busy} onclick={()=>{saved=reference;selected=reference.sessionId;reply=''}}>{reference.requestId} · {reference.state}</button>{/each}<button onclick={clearFinished} disabled={busy}>Clear finished references only</button></section>{/if}
  {#if saved}<section class="card"><h2>Original request</h2><p class="reference">Reference <code>{saved.requestId}</code></p><p>{saved.state==='unknown'?"Delivery not confirmed—don't resend.":saved.state==='queued'?'Waiting for the colleague to become available.':saved.state==='delivered'?'Received; response pending.':saved.state==='not_sent'?'Not sent.':'A response was recorded.'}</p><button onclick={reconcile} disabled={busy||saved.state==='not_sent'}>Check original response</button>{#if reply}<p class="reply">{reply}</p>{/if}</section>{/if}
</section>
<style>
  .team{display:grid;gap:1.2rem;max-width:62rem;margin:auto;min-width:0}.team>*{min-width:0}header{display:flex;flex-wrap:wrap;gap:1rem;align-items:start;justify-content:space-between}header>div{flex:1 1 22rem;min-width:0}h1{font-size:clamp(1.6rem,4vw,2.6rem);margin:.2rem 0}h2{font-size:1.1rem;margin:0 0 .7rem}.eyebrow{font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}p{line-height:1.55;margin:.4rem 0;overflow-wrap:anywhere}.card{padding:clamp(1rem,3vw,1.5rem);border:1px solid var(--border);border-radius:1rem;background:var(--surface);min-width:0;display:grid;gap:.7rem}.source{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}.source code,.source small{flex-basis:100%}code{overflow-wrap:anywhere;white-space:normal;font-size:.85em}label{font-weight:600}button,select,textarea{font:inherit;min-height:44px;max-width:100%;min-width:0;border-radius:.65rem;border:1px solid var(--border);padding:.65rem .8rem;color:var(--text);background:var(--surface)}button{cursor:pointer;overflow-wrap:anywhere;white-space:normal}button:disabled{cursor:default;opacity:.6}textarea{width:100%;resize:vertical;box-sizing:border-box}select{width:100%}.notice{border-left:3px solid var(--muted);padding:.6rem 1rem}.reply{white-space:pre-wrap;padding-top:.7rem;border-top:1px solid var(--border)}
</style>
