<script lang="ts">
 import SourceLink from '$lib/links/SourceLink.svelte';
 import type {GuideInline} from '../../../../shared/portal-guide-blocks.mjs';
 let {text,inlines}:{text:string;inlines?:GuideInline[]}=$props();
</script>
{#if inlines}{#each inlines as run}{#if run.emphasis==='strong'}<strong>{#if run.href}<SourceLink href={run.href} label={run.text}/>{:else}{run.text}{/if}</strong>{:else if run.emphasis==='em'}<em>{#if run.href}<SourceLink href={run.href} label={run.text}/>{:else}{run.text}{/if}</em>{:else if run.emphasis==='code'}<code>{#if run.href}<SourceLink href={run.href} label={run.text}/>{:else}{run.text}{/if}</code>{:else if run.href}<SourceLink href={run.href} label={run.text}/>{:else}{run.text}{/if}{/each}{:else}{text}{/if}
<style>code{font-size:.9em;background:color-mix(in srgb,currentColor 7%,transparent);padding:.1em .25em;border-radius:3px}strong{font-weight:700}</style>
