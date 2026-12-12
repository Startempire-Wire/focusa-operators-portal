<script lang="ts">
 import type{Snippet}from'svelte';import{LayoutDashboard}from'@lucide/svelte';
 import*as Card from'$lib/components/ui/card/index.js';
 let{title,description,icon:Icon=LayoutDashboard,headingLevel='h2',actions,compactDescription=false}:{title:string;description:string;icon?:typeof LayoutDashboard;headingLevel?:'h2'|'h3';actions?:Snippet;compactDescription?:boolean}=$props();
</script>
<Card.Header class={compactDescription?'business-card-heading phone-heading':'business-card-heading'}><div class="card-heading-main"><span class="business-card-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8}/></span><div class="card-heading-copy"><Card.Title><svelte:element this={headingLevel}>{title}</svelte:element></Card.Title><Card.Description><span class="business-card-purpose">{description}</span></Card.Description></div></div>{#if actions}<Card.Action>{@render actions()}</Card.Action>{/if}</Card.Header>
<style>
 :global(.business-card-heading){display:flex;align-items:flex-start;justify-content:space-between;gap:.6rem;padding:var(--card-pad,1rem) var(--card-pad,1rem) calc(var(--card-pad,1rem)*.75);border-bottom:1px solid color-mix(in srgb,var(--border) 45%,transparent)}.card-heading-main{display:flex;align-items:flex-start;gap:.65rem;min-width:0}.business-card-icon{width:35px;height:35px;display:inline-flex;align-items:center;justify-content:center;flex:none;border-radius:.65rem;background:var(--accent-bg);color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 20%,var(--border))}.card-heading-copy{min-width:0} :is(h2,h3){margin:0;font-size:clamp(1rem,.98rem + .14vw,1.1rem)!important;font-weight:720;line-height:1.35!important;letter-spacing:-.015em;overflow-wrap:anywhere}.business-card-purpose{display:block;font-size:.8rem;line-height:1.5;margin-top:.25rem;color:var(--muted);overflow-wrap:anywhere}
 :global(.phone-heading) .business-card-purpose{display:none}
</style>
