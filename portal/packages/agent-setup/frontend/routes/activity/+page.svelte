<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Business activity · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<BusinessWorkspace page="activity" />
