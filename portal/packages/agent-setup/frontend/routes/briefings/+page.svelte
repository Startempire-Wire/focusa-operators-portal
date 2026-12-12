<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
  import ExecutiveBriefings from '$lib/executive/ExecutiveBriefings.svelte';
</script>
<svelte:head>
  <title>Briefings · {portalProfile.portalName||portalProfile.assistantName}</title>
  <meta name="description" content="Current and previous saved business reports" />
</svelte:head>
<ExecutiveBriefings />
