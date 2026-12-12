<script lang="ts">
  import { onMount, tick } from 'svelte';
  import ExecutiveIcon from '$lib/shell/ExecutiveIcon.svelte';
  import {portalProfile} from '$lib/portal/installation';
  type Conversation = { id: string; title: string; created_at: string };
  type Turn = { id: string; input: string; output: string | null; status: 'pending' | 'complete' | 'failed'; executionState?: string; blockedByOperation?:string|null; created_at: string };
  let conversations = $state<Conversation[]>([]);
  let selected = $state('');
  let turns = $state<Turn[]>([]);
  let text = $state('');
  let error = $state('');
  let loading = $state(true);
  let admissions = $state<string[]>([]);
  let draftId = $state('initial');
  const scope = $derived(selected || `draft:${draftId}`);
  const sending = $derived(admissions.includes(scope));
  let conversationCursor = $state<number|null>(null);
  let turnCursor = $state<number|null>(null);
  let historyOpen = $state(false);
  let historyTrigger: HTMLButtonElement;
  async function closeHistory() { historyOpen = false; await tick(); if (!disposed) historyTrigger?.focus(); }
  let dispatchBlocked = $state(false);
  let messages: HTMLDivElement;
  let composer: HTMLTextAreaElement;
  const retries = new Map<string,{text:string;id:string;conversation:string}>();
  const drafts = new Map<string,string>();
  let generation = 0;
  let disposed = false;
  const pending = $derived(turns.some(t => t.status === 'pending'));
  const unknown = $derived(dispatchBlocked || turns.some(t => t.executionState === 'outcome_unknown' || (t.executionState === 'legacy_ambiguous' && t.status === 'failed')));
  async function api(path: string, body?: object) {
    const response = await fetch('/api/chat/' + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Your assistant is not available. Check your connection or sign in again.');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Your assistant could not finish that request.');
    return result;
  }
  async function scrollToLatest() { await tick(); messages?.scrollTo({ top: messages.scrollHeight, behavior: 'smooth' }); }
  async function refresh(id = selected) {
    if (!id) return;
    const version = generation;
    const result = await api(`conversations/${id}/messages`);
    if (!disposed && id === selected && version === generation) {
      const nearBottom=!messages||messages.scrollHeight-messages.scrollTop-messages.clientHeight<120;
      const previous=JSON.stringify(turns);const merged=new Map(turns.map(t=>[t.id,t]));
      for(const t of result.turns as Turn[])merged.set(t.id,t);
      turns=[...merged.values()];if(turnCursor===null||turns.length<=200)turnCursor=result.nextCursor??null;
      dispatchBlocked = result.dispatchBlocked === true;
      if(nearBottom&&previous!==JSON.stringify(turns))await scrollToLatest();
    }
  }
  async function choose(id: string) {
    drafts.set(scope,text);
    generation++; selected = id; turns = []; turnCursor=null; dispatchBlocked=false;error = ''; text = drafts.get(id)??''; historyOpen = false;
    try { await refresh(id); } catch (e) { error = (e as Error).message; }
    composer?.focus();
  }
  function resetConversation() { drafts.set(scope,text);generation++;draftId=crypto.randomUUID();selected='';turns=[];turnCursor=null;dispatchBlocked=false;text='';error='';historyOpen=false;void tick().then(()=>composer?.focus()); }
  async function loadConversations(before:number|null=null){
    const result=await api(`conversations${before?`?before=${before}`:''}`);
    conversations=before?[...conversations,...result.conversations]:result.conversations;conversationCursor=result.nextCursor??null;
  }
  async function olderTurns(){
    if(!selected||!turnCursor)return;const id=selected,version=generation;
    const result=await api(`conversations/${id}/messages?before=${turnCursor}`);
    if(!disposed&&id===selected&&version===generation){const merged=new Map([...result.turns,...turns].map(t=>[t.id,t]));turns=[...merged.values()] as Turn[];turnCursor=result.nextCursor??null;}
  }
  async function send() {
    if(!text.trim()||sending)return;
    const originalScope=scope,submitted=text,version=generation;
    let id=selected;admissions=[...admissions,originalScope];error='';
    try{
      if(!id){
        const result=await api('conversations',{title:submitted.trim().slice(0,70)||'New conversation'});id=result.id;
        conversations=[{id,title:submitted.trim().slice(0,70),created_at:new Date().toISOString()},...conversations];
        if(!disposed&&generation===version){generation++;selected=id;turns=[];turnCursor=null;}
        drafts.set(id,submitted);admissions=[...admissions,id];
      }
      let retry=retries.get(id);
      if(!retry||retry.text!==submitted){retry={text:submitted,id:crypto.randomUUID(),conversation:id};retries.set(id,retry);}
      await api(`conversations/${id}/messages`,{text:retry.text,requestId:retry.id});
      retries.delete(id);if(drafts.get(id)===submitted)drafts.delete(id);
      if(!disposed&&selected===id){if(text===submitted)text='';await refresh(id);await scrollToLatest();}
    }catch(e){if(!disposed&&(selected===id||scope===originalScope))error=(e as Error).message;}
    finally{admissions=admissions.filter(s=>s!==originalScope&&s!==id);if(!disposed&&selected===id)composer?.focus();}
  }
  function composerKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); void send(); }
  }
  onMount(() => {
    disposed = false;
    void (async () => {
      try { await loadConversations(); if (conversations[0]) await choose(conversations[0].id); }
      catch (e) { error = (e as Error).message; }
      finally { loading = false; }
    })();
    let polling = false;
    const timer = setInterval(async () => {
      if (polling || !selected || sending || disposed) return;
      polling = true;
      try { await refresh(); } catch (e) { if (!disposed) error = (e as Error).message; }
      finally { polling = false; }
    }, 2000);
    return () => { disposed = true; generation++; clearInterval(timer); };
  });
</script>

<section class="conversation" aria-labelledby="conversation-title">
  <header class="chat-header">
    <div class="identity">
      <span class="avatar" aria-hidden="true"><img src={portalProfile.logo} width="43" height="43" alt="" style="max-width:100%;max-height:100%;object-fit:contain" /></span>
      <div><h1 id="conversation-title">{portalProfile.assistantName}</h1><p>{#if !loading&&!error}<span class="presence" aria-hidden="true"></span>{/if}{error?'Connection needs checking':loading ? 'Connecting…' : portalProfile.tagline}</p></div>
    </div>
    <div class="header-actions">
      <button class="quiet" type="button" bind:this={historyTrigger} aria-expanded={historyOpen} aria-controls="conversation-history" onclick={() => historyOpen = !historyOpen}>
        <ExecutiveIcon name="history" size={18} /><span>History</span>
      </button>
      <button class="quiet" type="button" disabled={loading} onclick={resetConversation}>
        <ExecutiveIcon name="plus" size={18} /><span>New chat</span>
      </button>
    </div>
  </header>

  {#if historyOpen}
    <aside id="conversation-history" class="history" aria-label="Conversation history">
      <div class="history-heading"><div><span class="kicker">Recent</span><h2>Conversations</h2></div><button class="icon-button" aria-label="Close conversation history" onclick={closeHistory}>×</button></div>
      {#if conversations.length}
        <ul>{#each conversations as conversation (conversation.id)}<li><button class:current={conversation.id === selected} onclick={() => choose(conversation.id)}>{conversation.title}</button></li>{/each}</ul>
      {:else}<p>No previous conversations yet.</p>{/if}
      {#if conversationCursor}<button class="quiet" onclick={()=>void loadConversations(conversationCursor).catch(e=>error=e.message)}>Earlier conversations</button>{/if}
    </aside>
  {/if}

  <div class="messages" bind:this={messages} aria-label="Conversation messages" aria-busy={loading || pending}>
    {#if loading}
      <div class="center-state" role="status"><span class="pulse" aria-hidden="true"></span><p>Getting things ready…</p></div>
    {:else if !turns.length}
      <div class="welcome"><span class="welcome-mark" aria-hidden="true"><ExecutiveIcon name="sparkle" size={23} /></span><h2>What should we work through?</h2><p>Ask about today, delegate a follow-up, or think through a decision.</p></div>
    {/if}
    {#if turnCursor}<button class="quiet" onclick={()=>void olderTurns().catch(e=>error=e.message)}>Earlier messages</button>{/if}
    {#each turns as turn (turn.id)}
      <article class="message user"><div class="message-label">You</div><p>{turn.input}</p></article>
      <article class="message assistant"><div class="assistant-mark" aria-hidden="true"><img src={portalProfile.logo} width="34" height="34" alt="" style="max-width:100%;max-height:100%;object-fit:contain" /></div><div><div class="message-label">{portalProfile.assistantName}</div>
        {#if turn.executionState === 'outcome_unknown' || (turn.executionState === 'legacy_ambiguous' && turn.status === 'failed')}<p class="failed" role="status">We have not confirmed the result of this request. Do not send it again. You can still send other messages.</p>
        {:else if turn.blockedByOperation}<p class="working" role="status">This request is saved. A similar request still needs checking. Other messages can continue.</p>
        {:else if turn.status === 'pending'}<p class="working" role="status"><span class="pulse" aria-hidden="true"></span>{turn.executionState === 'queued' || turn.executionState === 'claimed' ? 'Your message is saved. You can keep chatting.' : 'Working on it…'}</p>
        {:else if turn.status === 'failed'}<p class="failed">I couldn’t finish that response. Your message is saved, and I won’t assume the work succeeded.</p>
        {:else}<p>{turn.output}</p>{/if}
      </div></article>
    {/each}
  </div>

  <div class="composer-wrap">
    {#if unknown}<p role="status" class="error">An earlier request needs checking. You can still send other messages.</p>{/if}
    {#if error}<p role="alert" class="error"><strong>Couldn’t connect.</strong> {error}</p>{/if}
    <form class="composer" onsubmit={event => { event.preventDefault(); void send(); }}>
      <label class="sr-only" for="live-message">Ask {portalProfile.assistantName}</label>
      <textarea bind:this={composer} id="live-message" bind:value={text} maxlength="10000" rows="2" disabled={loading} placeholder={`Ask ${portalProfile.assistantName}…`} onkeydown={composerKeydown}></textarea>
      <button class="send" type="submit" aria-label="Send message" disabled={loading || sending || !text.trim()}>
        <ExecutiveIcon name="send" size={20} />
      </button>
    </form>
    <div class="composer-meta"><span>Enter to send · Shift + Enter for a new line</span><details><summary>Your privacy and saved work</summary><p>Your messages are private and saved. A reply does not mean that a payment, filing or other work is finished.</p></details></div>
  </div>
</section>

<style>
  .conversation { position:relative; width:100%; min-width:0; min-height:calc(100dvh - (2 * var(--page-pad))); max-width:72rem; margin-inline:auto; display:grid; grid-template-rows:auto minmax(22rem,1fr) auto; overflow:hidden; border:1px solid color-mix(in srgb,var(--border) 72%,transparent); border-radius:1.35rem; background:var(--surface); box-shadow:0 24px 70px color-mix(in srgb,var(--text) 8%,transparent); }
  .chat-header { flex-wrap:wrap; min-width:0; min-height:76px; padding:1rem 1.25rem; display:flex; align-items:center; justify-content:space-between; gap:1rem; border-bottom:1px solid var(--border); }
  .identity,.header-actions,.assistant { display:flex; align-items:center; } .identity { gap:.8rem; min-width:0; max-width:100%; } .identity>div { min-width:0; }
  .avatar,.assistant-mark { display:grid; place-items:center; flex:0 0 auto; border-radius:.8rem; background:var(--accent); color:var(--on-accent); font-weight:800; }
  .avatar { width:2.7rem; height:2.7rem; } .assistant-mark { width:2.15rem; height:2.15rem; font-size:.72rem; margin-top:.1rem; }
  h1 { margin:0; font-size:1.08rem; letter-spacing:-.015em; } .identity p { margin:.22rem 0 0; color:var(--muted); font-size:.82rem; }
  .presence { display:inline-block; width:.48rem; height:.48rem; margin-right:.4rem; border-radius:50%; background:var(--success); box-shadow:0 0 0 3px color-mix(in srgb,var(--success) 15%,transparent); }
  .header-actions { gap:.35rem; } button { font:inherit; }
  .quiet { min-height:44px; padding:.58rem .75rem; display:inline-flex; align-items:center; gap:.45rem; color:var(--muted); background:transparent; border:1px solid transparent; border-radius:.75rem; cursor:pointer; }
  .quiet:hover,.quiet:focus-visible { color:var(--text); background:var(--surface-alt); border-color:var(--border); } .quiet:disabled { opacity:.45; cursor:not-allowed; }
  .history { position:absolute; z-index:4; inset:76px 0 auto auto; width:min(24rem,100%); max-height:calc(100% - 76px); padding:1.15rem; overflow:auto; background:var(--surface); border-left:1px solid var(--border); border-bottom:1px solid var(--border); border-radius:0 0 0 1rem; box-shadow:-20px 24px 50px color-mix(in srgb,var(--text) 10%,transparent); }
  .history-heading { display:flex; align-items:flex-start; justify-content:space-between; } .history h2 { margin:.15rem 0 1rem; font-size:1.25rem; }.kicker { color:var(--accent); font-size:.72rem; font-weight:750; text-transform:uppercase; letter-spacing:.11em; }
  .icon-button { width:2.75rem; height:2.75rem; border:0; border-radius:.7rem; color:var(--muted); background:transparent; font-size:1.5rem; cursor:pointer; }
  .history ul { list-style:none; margin:0; padding:0; display:grid; gap:.25rem; }.history li button { width:100%; min-height:44px; padding:.7rem .8rem; border:0; border-radius:.7rem; text-align:left; color:var(--text); background:transparent; cursor:pointer; }.history li button:hover,.history li button.current { background:var(--accent-bg); }.history li button.current { color:var(--accent); font-weight:700; }
  .messages { min-width:0; padding:clamp(1.2rem,3vw,2.5rem); overflow-y:auto; display:flex; flex-direction:column; gap:1.5rem; scroll-behavior:smooth; }
  .welcome,.center-state { margin:auto; max-width:32rem; text-align:center; }.welcome-mark { display:grid; place-items:center; width:3.5rem; height:3.5rem; margin:0 auto 1rem; border-radius:1.15rem; color:var(--accent); background:var(--accent-bg); font-size:1.45rem; }.welcome h2 { margin:0; font-size:clamp(1.6rem,3vw,2.3rem); letter-spacing:-.035em; overflow-wrap:anywhere; }.welcome p,.center-state p { color:var(--muted); line-height:1.6; }
  .message { max-width:min(46rem,88%); overflow-wrap:anywhere; }.message p { margin:.3rem 0 0; white-space:pre-wrap; line-height:1.65; }.message-label { color:var(--muted); font-size:.75rem; font-weight:750; letter-spacing:.035em; }
  .message.user { align-self:flex-end; padding:.9rem 1.1rem; border-radius:1.15rem 1.15rem .25rem 1.15rem; background:var(--user-message); }.message.assistant { align-self:flex-start; align-items:flex-start; gap:.75rem; }.assistant > div:last-child { min-width:0; }
  .working { color:var(--muted); }.pulse { display:inline-block; width:.6rem; height:.6rem; margin-right:.45rem; border-radius:50%; background:var(--accent); animation:pulse 1.4s ease-in-out infinite; }.failed,.error { color:var(--error); }
  .composer-wrap { min-width:0; padding:.75rem 1rem 1rem; background:linear-gradient(transparent,var(--surface) 24%); }.composer { display:flex; align-items:flex-end; gap:.5rem; padding:.5rem; border:1px solid var(--border); border-radius:1rem; background:var(--input); box-shadow:0 8px 30px color-mix(in srgb,var(--text) 6%,transparent); }.composer:focus-within { border-color:var(--focus); box-shadow:0 0 0 3px color-mix(in srgb,var(--focus) 18%,transparent); }
  textarea { flex:1; min-width:0; min-height:48px; max-height:12rem; resize:none; padding:.72rem .75rem; border:0; outline:0; color:var(--text); background:transparent; font:inherit; line-height:1.45; }.send { flex:0 0 auto; width:2.75rem; height:2.75rem; display:grid; place-items:center; border:0; border-radius:.8rem; color:var(--on-accent); background:var(--accent); cursor:pointer; }.send:disabled { opacity:.38; cursor:not-allowed; }
  .composer-meta { min-height:1.5rem; padding:.45rem .35rem 0; display:flex; justify-content:space-between; gap:.75rem; color:var(--muted); font-size:.72rem; }.composer-meta details { max-width:24rem; text-align:right; }.composer-meta summary { cursor:pointer; }.composer-meta p { margin:.45rem 0 0; line-height:1.45; }
  .error { margin:0 0 .55rem; padding:.7rem .85rem; border-radius:.75rem; background:color-mix(in srgb,var(--error) 8%,transparent); font-size:.9rem; }.sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
  @keyframes pulse { 50% { opacity:.35; transform:scale(.85); } }
  @media(prefers-reduced-motion:reduce){.pulse{animation:none}.messages{scroll-behavior:auto}}
  @media(max-width:767px){.conversation{min-height:calc(100dvh - 6.5rem); border-radius:0; border-inline:0}.chat-header{padding:.8rem}.identity{min-width:0}.identity h1{white-space:normal}.welcome{max-width:100%}.welcome h2{font-size:1.65rem}.welcome p{font-size:.95rem}.composer-meta details{max-width:100%}.quiet span{display:none}.quiet{width:44px;justify-content:center}.messages{padding:1.25rem .9rem}.message{max-width:94%}.composer-wrap{padding:.65rem}.composer-meta>span{display:none}.composer-meta{justify-content:flex-end}.history{inset:69px 0 0 0;width:100%;max-height:none;border-left:0;border-radius:0}}
  @container page (max-width:38rem) {
    .header-actions { flex-wrap:wrap; }
    .quiet span { display:none; }
    .quiet { width:44px; padding:.5rem; justify-content:center; }
    .composer-meta { flex-wrap:wrap; }
  }
</style>
