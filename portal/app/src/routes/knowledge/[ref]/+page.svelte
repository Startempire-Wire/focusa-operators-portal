<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
 import {page} from '$app/stores';
</script>
<svelte:head><title>Record · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<BusinessWorkspace page="knowledge" ref={$page.params.ref} />
