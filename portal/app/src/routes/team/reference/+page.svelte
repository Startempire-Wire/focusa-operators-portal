<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import {onMount} from 'svelte';
 import {afterNavigate} from '$app/navigation';
 import MarkdownDocument from '$lib/strategy/components/MarkdownDocument.svelte';
 import DocumentMeta from '$lib/strategy/components/DocumentMeta.svelte';
 import TableOfContents from '$lib/strategy/components/TableOfContents.svelte';
 import type {KnowledgeDocument} from '$lib/strategy/knowledgeTypes';
 let documents:KnowledgeDocument[]=$state([]),requested=$state('chief-of-staff'),query=$state(''),error=$state(''),loading=$state(true);
 const active=$derived(documents.find(d=>d.slug===requested));
 const links=$derived(Object.fromEntries(documents.map(d=>[d.sourcePath,d.slug])));
 const filtered=$derived(documents.filter(d=>(d.title+' '+d.summary).toLowerCase().includes(query.toLowerCase().trim())));
 afterNavigate(()=>{requested=new URL(location.href).searchParams.get('doc')??'chief-of-staff';});
 onMount(()=>{void(async()=>{try{const r=await fetch('/api/chat/technical/reference',{cache:'no-store',credentials:'same-origin'});if(r.redirected||!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error();const d=await r.json();if(!Array.isArray(d.documents))throw Error();documents=d.documents;}catch{documents=[];error='These references are not available in this session.';}finally{loading=false;}})();});
</script>
<svelte:head><title>Engineering references · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<header><h1>Repository references</h1><p>Internal documents for authorized technical work.</p></header>
{#if loading}<p role="status">Loading approved references…</p>{:else if error}<p role="alert">{error}</p>{:else}
<div class="viewer"><aside aria-label="Approved references"><label>Find a reference<input bind:value={query} type="search" autocomplete="off" /></label><nav>{#each filtered as d}<a href={`/team/reference?doc=${encodeURIComponent(d.slug)}`} aria-current={d.slug===requested?'page':undefined}>{d.title}</a>{/each}</nav></aside><section aria-label="Selected reference">{#if active}<h2>{active.title}</h2><p>{active.summary}</p><DocumentMeta document={active} {documents}/><details><summary>On this page</summary><TableOfContents headings={active.headings}/></details><MarkdownDocument markdown={active.markdown} sourcePath={active.sourcePath} documentLinks={links}/>{:else}<p role="status">This reference is not in the approved list.</p><a href="/team/reference?doc=chief-of-staff">Open the main strategy</a>{/if}</section></div>
{/if}
<style>h1{font-size:1.4rem}header p{color:var(--muted)}.viewer{display:grid;gap:1rem;grid-template-columns:minmax(0,1fr)}aside,section{min-width:0;padding:.8rem;background:var(--surface);border:1px solid var(--border);border-radius:.5rem}label{display:grid;gap:.4rem}input{font:inherit;min-height:44px;max-width:100%;box-sizing:border-box;background:var(--input);color:var(--text);border:1px solid var(--border);padding:.5rem}nav{display:grid;gap:.3rem;margin-top:.7rem}a{color:var(--accent);min-height:44px;align-content:center;overflow-wrap:anywhere}a[aria-current]{font-weight:700}summary{min-height:44px;align-content:center}a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--focus);outline-offset:3px}@media(min-width:1024px){.viewer{grid-template-columns:minmax(14rem,20rem) minmax(0,1fr)}}</style>
