<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Bills &amp; payments · {portalProfile.portalName||portalProfile.assistantName}</title><meta name="description" content="Recorded bills, payment reports and their supporting sources" /></svelte:head>
<BusinessWorkspace page="money" />
