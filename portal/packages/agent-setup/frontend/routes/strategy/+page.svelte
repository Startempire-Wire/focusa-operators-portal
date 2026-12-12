<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import {page} from '$app/stores';
 import {browser} from '$app/environment';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
 const savedReference=$derived(browser&&$page.url.searchParams.has('doc'));
</script>
<svelte:head><title>Records · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Connected business records and source documents" /></svelte:head>
{#if savedReference}<p class="saved-reference" role="status">This saved reference link does not identify a connected business record here. Originals have not been deleted. You can find connected source documents below.</p>{/if}
<BusinessWorkspace page="knowledge" />
<style>.saved-reference{max-width:76rem;margin:0 auto .8rem;padding:.65rem .8rem;border-left:3px solid var(--accent);background:var(--surface-alt);font-size:.82rem;line-height:1.6;color:var(--text)}</style>
