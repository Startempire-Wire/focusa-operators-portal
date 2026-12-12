<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
  import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Decisions and requests · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Saved business requests and their recorded progress" /></svelte:head>
<BusinessWorkspace page="actions" />
