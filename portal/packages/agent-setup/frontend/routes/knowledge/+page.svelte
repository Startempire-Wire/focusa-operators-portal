<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
  import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Business records · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Connected business documents and dated records" /></svelte:head>
<BusinessWorkspace page="knowledge" />
