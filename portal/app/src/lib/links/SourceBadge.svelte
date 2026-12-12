<script lang="ts">
 import{Globe,ArrowUpRight}from'@lucide/svelte';
 import{sourceProvider,sourceHref,type SourceProvider}from'./source-provider';
 let{provider=null,href=null,external=false,size=18}:{provider?:SourceProvider|null;href?:string|null;external?:boolean;size?:number}=$props();
 const identity=$derived(sourceProvider(provider));
 const safeHref=$derived(sourceHref(href));
 const newTab=$derived(external||!!safeHref&&!safeHref.startsWith('/'));
 const pixels=$derived(Number.isFinite(size)?Math.max(18,Math.min(24,size)):18);
</script>
{#snippet contents()}
 <span class="provider-icon" aria-hidden="true">{#if identity?.asset}<img src={identity.asset} width={pixels} height={pixels} alt=""/>{:else}<Globe size={pixels}/>{/if}</span>
 <span>{identity?.label??'Original source'}</span>
 {#if newTab}<span class="new-tab"><ArrowUpRight size={14} aria-hidden="true"/><span>New tab</span></span>{/if}
{/snippet}
{#if safeHref}<a class="source-badge source-badge-link" href={safeHref} target={newTab?'_blank':undefined} rel={newTab?'noopener noreferrer':undefined} aria-label={(identity?.label??'Original source')+(newTab?' · opens in a new tab':'')}>{@render contents()}</a>
{:else if identity||external}<span class="source-badge">{@render contents()}</span>{/if}
<style>
 .source-badge{display:inline-flex;align-items:center;gap:.35rem;max-width:100%;font-size:.78rem;line-height:1.45;color:var(--muted);vertical-align:middle;overflow-wrap:anywhere}.provider-icon{display:inline-flex;align-items:center;flex:none}.provider-icon img{display:block;object-fit:contain;max-width:24px;max-height:24px}.new-tab{display:inline-flex;align-items:center;gap:.15rem;font-size:.72rem;white-space:nowrap}.new-tab :global(svg){flex:none}.source-badge-link{min-height:44px;color:var(--accent);text-decoration:underline;text-underline-offset:.18em}.source-badge-link:focus-visible{outline:2px solid var(--focus,var(--accent));outline-offset:3px;border-radius:.25rem}
</style>
