<script lang="ts">
 import OfficeFeature from '$lib/portal/OfficeFeature.svelte';
 import {portalProfile} from '$lib/portal/installation';
  import ExecutiveBriefings from '$lib/executive/ExecutiveBriefings.svelte';
</script>
<svelte:head>
  <title>Reports · {portalProfile.portalName||portalProfile.assistantName}</title>
  <meta name="description" content="Current and previous saved business reports" />
</svelte:head>
<OfficeFeature name="reports"><ExecutiveBriefings /></OfficeFeature>
