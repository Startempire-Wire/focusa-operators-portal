<script lang="ts">
 import type {Snippet} from 'svelte';
 import {features} from './features.svelte';
 import {portalProfile} from './installation';
 let {name,children}:{name:'chat'|'reports'|'predictions'|'evidence';children:Snippet}=$props();
 const copy={
  reports:['Reports','The report library is not connected. Saved reports will appear here once the library is linked.'],
  predictions:['Foresight','This office has no forecast source yet. Connect forecast history before reviewing predictions.'],
  evidence:['Project evidence','This office is not linked to a project evidence library.'],
  chat:['Ask your assistant','Chat is not connected inside this office. No message has been sent.']
 };
</script>
{#if !features.checked}
 <p role="status">Checking {copy[name][0].toLowerCase()}…</p>
{:else if features.office[name]===false}
 <section class="setup" aria-label={copy[name][0]}>
  {#if name==='evidence'}<h2>{copy[name][0]}</h2>{:else}<h1>{copy[name][0]}</h1>{/if}
  {#if name==='chat'&&features.assistantLink}
   <p>Continue in your private chat with {portalProfile.assistantName}. It opens in a new tab and may ask you to sign in.</p>
   <a class="primary" href={features.assistantLink} rel="noopener noreferrer" target="_blank">Open {portalProfile.assistantName} chat ↗</a>
  {:else}
   <p>{copy[name][1]}</p>
   <a href="/settings?section=connections#office-sources">View office connections →</a>
  {/if}
 </section>
{:else}
 {@render children()}
{/if}
<style>
 .setup{background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:1rem;padding:clamp(1rem,3vw,2rem);margin-block:.8rem;max-width:46rem;overflow-wrap:anywhere}
 .setup h1,.setup h2{margin:0;font-size:1.35rem;line-height:1.32}
 .setup p{line-height:1.55;color:var(--muted);margin:.7rem 0}
 .setup a{display:inline-flex;align-items:center;min-height:44px;color:var(--accent);font-weight:650}
 .setup a.primary{background:var(--accent);color:var(--on-accent);border-radius:.75rem;padding:.6rem 1rem;text-decoration:none}
</style>
