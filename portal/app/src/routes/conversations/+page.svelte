<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Request history · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Original office requests, their saved responses and recorded progress" /></svelte:head>
<BusinessWorkspace page="conversations" />
