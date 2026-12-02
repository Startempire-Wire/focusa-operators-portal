<script lang="ts">
  import { onMount } from 'svelte';
  type Issue = { id:string; title:string; status:string; priority:number|null; assignee:string|null; updatedAt:string|null };
  type Context = {
    checkedAt:string; operator:string; conversations:number; gatewayResponding:boolean; actionCount:number;
    turnCounts:Array<{status:string;count:number}>;
    activity:Array<{id:string;status:string;created_at:string;title:string}>;
    actions:Array<{id:string;title:string;details:string;status:string;created_at:string}>;
    source:{available:boolean;exportedAt:string|null;revision:string|null;stale:boolean;issues:Issue[];services:Array<{name:string;responding:boolean;checkedAt:string}>};
  };
  let { view }: { view:'today'|'work'|'actions'|'activity'|'settings' } = $props();
  let data=$state<Context|null>(null), error=$state(''), loading=$state(true), saving=$state(false);
  let query=$state(''), showClosed=$state(false), title=$state(''), details=$state('');
  let disposed=false;
  const issues=$derived((data?.source.issues??[]).filter(i=>(showClosed || i.status!=='closed') && `${i.id} ${i.title} ${i.assignee??''}`.toLowerCase().includes(query.toLowerCase())));
  const count=(status:string)=>data?.turnCounts.find(c=>c.status===status)?.count??0;
  const date=(value:string|null)=>value?new Date(value).toLocaleString():'Not available';
  async function load() {
    try {
      const r=await fetch('/api/chat/context',{cache:'no-store'});
      if(!r.ok || !r.headers.get('content-type')?.includes('application/json')) throw Error('System context is unavailable. Check your sign-in and retry.');
      const value=await r.json();if(!disposed){data=value;error='';}
    } catch(e) {if(!disposed)error=(e as Error).message;} finally{if(!disposed)loading=false;}
  }
  async function recordAction() {
    if(!title.trim() || saving)return;saving=true;error='';
    try {
      const r=await fetch('/api/chat/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,details})});
      const result=await r.json();if(!r.ok)throw Error(result.error??'Could not record action');
      title='';details='';await load();
    } catch(e){error=(e as Error).message;}finally{saving=false;}
  }
  onMount(()=>{disposed=false;void load();let checking=false;const timer=setInterval(async()=>{if(checking)return;checking=true;try{await load();}finally{checking=false;}},30000);return()=>{disposed=true;clearInterval(timer);};});
</script>

<div class="system-view">
  <div class="refresh"><span>{data?`Checked ${date(data.checkedAt)}`:'Connecting to the server…'}</span><button onclick={load} disabled={loading}>Refresh</button></div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if loading}<p role="status">Loading system records…</p>{/if}
  {#if data}
    {#if view==='today'}
      <section class="metrics" aria-label="Your recorded activity">
        <a href="/talk"><strong>{data.conversations}</strong><span>Saved conversations</span></a>
        <a href="/activity"><strong>{count('complete')}</strong><span>Completed replies</span></a>
        <a href="/actions"><strong>{data.actionCount}</strong><span>Recorded actions</span></a>
      </section>
      <section class="panel"><h2>Continue with Lucy</h2><p>{count('pending')} replies in progress. {count('failed')} replies could not finish.</p><a href="/talk">Open conversations →</a></section>
      <section class="panel"><h2>Priority work</h2>
        {#if !data.source.available}<p>The issue source is unavailable.</p>
        {:else if !issues.length}<p>No open issues in the latest source snapshot.</p>
        {:else}{#each issues.slice(0,5) as issue}<p><strong>{issue.id}</strong> · {issue.title} <span class="status">{issue.status.replaceAll('_',' ')}</span></p>{/each}{/if}
        <a href="/work">View tracked work →</a>
      </section>
      <section class="panel"><h2>Operating knowledge</h2><p>Read the approved strategy, infrastructure records, and operating documents with their source revision.</p><a href="/strategy">Open knowledge →</a></section>
    {/if}
    {#if view==='work'}
      <div class="filters"><label for="work-filter">Search tracked work</label><input id="work-filter" type="search" bind:value={query} /><label class="toggle"><input type="checkbox" bind:checked={showClosed} /> Include closed issues</label></div>
      {#if !data.source.available}<p role="status">The issue source is unavailable. No work records have been substituted.</p>
      {:else}
        <p class="source">Source: Beads · exported {date(data.source.exportedAt)}{data.source.stale?' · refresh overdue':''}. Issue status records assignment progress, not a worker-process health check.</p>
        <div class="work-grid">{#each issues as issue (issue.id)}<article class="panel"><div class="meta">{issue.id} · {issue.priority===null?'Priority unrecorded':`P${issue.priority}`}</div><h2>{issue.title}</h2><span class="status">{issue.status.replaceAll('_',' ')}</span><p>Owner: {issue.assignee??'Unassigned'}</p><p class="source">Updated {date(issue.updatedAt)}</p></article>{/each}</div>
        {#if !issues.length}<p>No issues match this view.</p>{/if}
      {/if}
    {/if}
    {#if view==='actions'}
      <section class="panel"><h2>Record an action</h2><form onsubmit={e=>{e.preventDefault();void recordAction();}}><label for="action-title">Action title</label><input id="action-title" bind:value={title} maxlength="200" required /><label for="action-details">Details</label><textarea id="action-details" bind:value={details} maxlength="10000" rows="3"></textarea><p class="source">Saving records the request on the server. It does not approve or execute external work.</p><button disabled={saving||!title.trim()}>{saving?'Saving…':'Record action'}</button></form></section>
      {#each data.actions as action (action.id)}<article class="panel"><h2>{action.title}</h2><span class="status">{action.status}</span><p class="preserve">{action.details}</p><p class="source">Recorded {date(action.created_at)}</p></article>{/each}
      {#if !data.actions.length}<p>No actions have been recorded for this operator.</p>{/if}
    {/if}
    {#if view==='activity'}
      <p>The 50 most recent conversation turns recorded for your signed-in operator.</p>
      {#each data.activity as turn (turn.id)}<article class="panel"><h2>{turn.title}</h2><p>Reply status: <strong>{turn.status}</strong></p><p class="source">Message received {date(turn.created_at)}</p><a href="/talk">Open conversations</a></article>{/each}
      {#if !data.activity.length}<p>No conversation activity is recorded yet.</p>{/if}
    {/if}
    {#if view==='settings' || view==='today'}
      <section class="panel"><h2>System status</h2><dl><div><dt>Signed-in operator</dt><dd>{data.operator}</dd></div><div><dt>Chat service</dt><dd>Responding · {date(data.checkedAt)}</dd></div><div><dt>OpenClaw Gateway</dt><dd>{data.gatewayResponding?'Responding':'Not responding'} · {date(data.checkedAt)}</dd></div>{#each data.source.services as service}<div><dt>{service.name}</dt><dd>{service.responding?'Responding at last check':'Unavailable at last check'} · {date(service.checkedAt)}</dd></div>{/each}</dl><p class="source">Health checks show service reachability. They do not establish tool authorization or a completed integration.</p></section>
      {#if view==='settings'}<section class="panel"><h2>Source and storage</h2><p>Conversations and recorded actions are stored on the VPS for the authenticated operator. Work records come from the authoritative Beads export.</p><p>Work source: {data.source.available?'Available':'Unavailable'} · {date(data.source.exportedAt)}{data.source.stale?' · refresh required':''}</p><p class="source">Source revision: {data.source.revision??'Unavailable'}</p><a href="/strategy?doc=infrastructure">Read infrastructure records</a></section>{/if}
    {/if}
  {/if}
</div>

<style>
  .system-view { max-width:90rem; }
  .refresh { display:flex; justify-content:space-between; align-items:center; gap:var(--space); color:var(--muted); margin-bottom:var(--space); font-size:.875rem; }
  .refresh span { min-width:0; overflow-wrap:anywhere; }
  .panel { padding:var(--card-pad); border:1px solid var(--border); border-radius:var(--radius); background:var(--surface); margin:0 0 var(--space); min-width:0; overflow-wrap:anywhere; }
  .panel h2 { font-size:clamp(1.125rem,1rem + .5vw,1.5rem); margin:.2rem 0 var(--space); }
  .panel p { line-height:var(--reading-line); margin-block:var(--space); }
  .panel > a { display:inline-flex; align-items:center; min-height:44px; }
  .metrics { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space); margin-bottom:var(--space); }
  .metrics a { display:flex; align-items:center; gap:var(--space); padding:var(--card-pad); border:1px solid var(--border); border-radius:var(--radius); text-decoration:none; background:var(--surface); }
  .metrics strong { font-size:clamp(1.5rem,1rem + 1.2vw,2.5rem); }
  .metrics span { min-width:0; color:var(--muted); overflow-wrap:anywhere; }
  .source,.meta { font-size:.875rem; color:var(--muted); line-height:var(--reading-line); }
  .status { display:inline-block; padding:.3rem .65rem; background:var(--accent-bg); border:1px solid var(--border); border-radius:2rem; font-size:.8rem; }
  .work-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space); }
  .work-grid .panel { margin:0; }
  .filters { margin:var(--space) 0; }
  label { display:block; margin:var(--space) 0 .4rem; }
  input:not([type=checkbox]),textarea { width:100%; min-width:0; padding:var(--control-pad); background:var(--input); color:var(--text); border:1px solid var(--border); border-radius:.6rem; }
  textarea { resize:vertical; }
  .toggle { display:flex; gap:.5rem; align-items:center; min-height:44px; }
  button { padding:var(--control-pad) 1rem; border:1px solid var(--border); border-radius:.7rem; background:var(--accent-bg); color:var(--text); cursor:pointer; }
  button:disabled { opacity:.5; cursor:not-allowed; }
  .preserve { white-space:pre-wrap; }
  dl { margin:0; }
  dl div { display:grid; gap:.4rem; padding:var(--control-pad) 0; border-bottom:1px solid var(--border); }
  dd { margin:0; color:var(--muted); }
  .error { color:var(--error); }
  @media(min-width:768px) { .metrics { grid-template-columns:repeat(3,minmax(0,1fr)); } .metrics a { display:grid; } }
  @media(min-width:1024px) { .work-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } dl div { grid-template-columns:1fr 2fr; } dd { text-align:right; } }
  @media(min-width:1440px) { .work-grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
</style>
