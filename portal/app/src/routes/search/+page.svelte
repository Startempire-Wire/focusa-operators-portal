<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Search records · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Find connected work, recorded financial reports and document metadata" /></svelte:head>
<BusinessWorkspace page="search" />
