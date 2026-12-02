<script lang="ts">
  import { onMount } from 'svelte';
  type Conversation = { id: string; title: string; created_at: string };
  type Turn = { id: string; input: string; output: string | null; status: 'pending' | 'complete' | 'failed'; created_at: string };
  let conversations = $state<Conversation[]>([]);
  let selected = $state('');
  let turns = $state<Turn[]>([]);
  let text = $state('');
  let error = $state('');
  let loading = $state(true);
  let sending = $state(false);
  let retry: { text: string; id: string; conversation: string } | null = null;
  let generation = 0;
  let disposed = false;
  const pending = $derived(turns.some(t => t.status === 'pending'));
  async function api(path: string, body?: object) {
    const response = await fetch('/api/chat/' + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Chat service is unavailable or sign-in is required.');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Chat request failed');
    return result;
  }
  async function refresh(id = selected) {
    if (!id) return;
    const version = generation;
    const result = await api(`conversations/${id}/messages`);
    if (!disposed && id === selected && version === generation) turns = result.turns;
  }
  async function choose(id: string) {
    if (sending) return;
    generation++; selected = id; turns = []; error = ''; text = ''; retry = null;
    try { await refresh(id); } catch (e) { error = (e as Error).message; }
  }
  async function create() {
    const result = await api('conversations', { title: text.trim().slice(0,70) || 'New conversation' });
    conversations = (await api('conversations')).conversations;
    generation++; selected = result.id; turns = []; retry = null;
    return result.id as string;
  }
  async function send() {
    if (!text.trim() || sending || pending) return;
    sending = true; error = '';
    try {
      const id = selected || await create();
      if (!retry || retry.text !== text || retry.conversation !== id) retry = { text, id: crypto.randomUUID(), conversation: id };
      await api(`conversations/${id}/messages`, { text: retry.text, requestId: retry.id });
      text = ''; retry = null; await refresh(id);
    } catch (e) { error = (e as Error).message; }
    finally { sending = false; }
  }
  onMount(() => {
    disposed = false;
    void (async () => {
      try { conversations = (await api('conversations')).conversations; if (conversations[0]) await choose(conversations[0].id); }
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

<section class="live-chat" aria-labelledby="live-chat-title">
  <header><div><p class="eyebrow">VPS-backed conversation</p><h2 id="live-chat-title">Talk with Lucy</h2></div><button disabled={sending || loading} onclick={() => { generation++; selected = ''; turns = []; text = ''; error = ''; retry = null; }}>New conversation</button></header>
  <p class="description">Messages and replies are saved on the server for this signed-in operator. This chat does not claim to have sent messages, changed external systems, or completed work unless a connected tool verifies it.</p>
  <label for="live-conversation">Saved conversations</label>
  <select id="live-conversation" value={selected} disabled={sending || loading} onchange={e => choose(e.currentTarget.value)}>
    <option value="">New conversation</option>
    {#each conversations as c (c.id)}<option value={c.id}>{c.title}</option>{/each}
  </select>
  {#if loading}<p role="status">Connecting to the chat service…</p>{/if}
  <div class="messages" aria-label="Conversation messages">
    {#each turns as turn (turn.id)}
      <article class="message user"><strong>You</strong><p>{turn.input}</p></article>
      <article class="message assistant"><strong>Lucy</strong>
        {#if turn.status === 'pending'}<p role="status">Working on your reply…</p>
        {:else if turn.status === 'failed'}<p class="failed">The assistant could not finish this reply. Your message is saved. No successful result is claimed; you can send a follow-up to try again.</p>
        {:else}<p>{turn.output}</p>{/if}
      </article>
    {/each}
    {#if !loading && !turns.length}<p>Start a conversation below.</p>{/if}
  </div>
  <form onsubmit={e => { e.preventDefault(); void send(); }}>
    <label for="live-message">Your message</label>
    <textarea id="live-message" bind:value={text} maxlength="10000" rows="4" disabled={sending} aria-describedby="live-message-help"></textarea>
    <p id="live-message-help">{text.length.toLocaleString()} / 10,000 characters. AI replies can be mistaken; review consequential advice.</p>
    <button type="submit" disabled={loading || sending || pending || !text.trim()}>{sending ? 'Saving message…' : pending ? 'Waiting for Lucy…' : 'Send to Lucy'}</button>
  </form>
  {#if error}<p role="alert" class="failed">{error}</p>{/if}
</section>

<style>
  .live-chat { border:1px solid var(--border); border-radius:var(--radius); padding:var(--card-pad); margin-bottom:var(--space); background:var(--surface); }
  header { display:flex; align-items:center; justify-content:space-between; gap:var(--space); flex-wrap:wrap; }
  h2 { margin:.4rem 0; font-size:clamp(1.25rem,1rem + .7vw,1.75rem); } .eyebrow { text-transform:uppercase; letter-spacing:.12em; font-size:.8rem; color:var(--accent); }
  .description, #live-message-help { color:var(--muted); line-height:var(--reading-line); }
  label { display:block; margin:var(--space) 0 .4rem; font-weight:600; }
  select, textarea { width:100%; min-width:0; padding:var(--control-pad); background:var(--input); color:var(--text); border:1px solid var(--border); border-radius:.7rem; }
  textarea { resize:vertical; } .messages { margin:var(--space) 0; display:grid; gap:var(--space); }
  .message { padding:var(--card-pad); border:1px solid var(--border); border-radius:var(--radius); overflow-wrap:anywhere; }
  .message p { white-space:pre-wrap; line-height:var(--reading-line); margin:.6rem 0 0; }
  .user { background:var(--user-message); } .assistant { background:var(--accent-bg); } .failed { color:var(--error); }
  button { padding:var(--control-pad) 1rem; background:var(--accent-bg); color:var(--text); border:1px solid var(--border); border-radius:.7rem; cursor:pointer; }
  button:disabled { opacity:.55; cursor:not-allowed; }
</style>
