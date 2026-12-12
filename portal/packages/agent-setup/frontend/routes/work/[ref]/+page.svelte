<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
 import {page} from '$app/stores';
</script>
<svelte:head><title>Work record · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<BusinessWorkspace page="work" ref={$page.params.ref} />
