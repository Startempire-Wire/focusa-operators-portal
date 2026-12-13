<script lang="ts">
 import {features,type Feature} from './features.svelte';
 const sections:[Feature,string,string][]=[
  ['calendar','Calendar','/calendar'],['workforce','Bots & workflows','/today?view=desk&section=workforce'],
  ['records','Work, bills & records','/work'],['reports','Reports','/briefings'],
  ['predictions','Foresight','/today?view=outlook'],['evidence','Project evidence','/work'],
  ['chat','Assistant chat','/talk'],['network','Network & system','/system']
 ];
</script>
{#if features.checked&&Object.keys(features.office).length}
 <section id="office-sources">
  <h2>Office connections</h2>
  <p>These are the sources assigned to this office. Open a page to check its latest data.</p>
  <dl>
   {#each sections as [key,title,url]}
    {#if key!=='network'||features.office.network}<div><dt>{#if features.office[key]||key==='chat'&&features.assistantLink}<a href={url}>{title} →</a>{:else}{title}{/if}</dt>
    <dd>{features.office[key]?'Configured':key==='chat'&&features.assistantLink?'Private link':features.office[key]===false?'Not connected':'Not checked'}</dd></div>{/if}
   {/each}
  </dl>
 </section>
{/if}
<style>
 section{padding:var(--card-pad,1rem);border:1px solid var(--border);border-radius:1rem;background:var(--surface);margin-bottom:1rem;scroll-margin-top:calc(var(--portal-header-height,5rem) + 1rem)}
 h2{margin:0;font-size:1.2rem}
 p{color:var(--muted);font-size:.9rem;line-height:1.5;max-width:58ch}
 dl{margin:0}div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.55rem;align-items:center;padding-block:.3rem;min-height:46px;border-top:1px solid var(--border);font-size:.9rem;line-height:1.4}
 dt{font-weight:600;overflow-wrap:break-word}dd{margin:0;color:var(--muted);font-size:.83rem}
 a{display:flex;align-items:center;min-height:44px;color:var(--accent)}
</style>
