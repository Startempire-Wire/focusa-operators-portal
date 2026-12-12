<script lang="ts">
 import OfficeFeature from '$lib/portal/OfficeFeature.svelte';
 import WorkstreamEvidence from '$lib/records/WorkstreamEvidence.svelte';
 import {portalProfile} from '$lib/portal/installation';
  import BusinessWorkspace from '$lib/executive/BusinessWorkspace.svelte';
</script>
<svelte:head><title>Work · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<BusinessWorkspace page="work" />
<OfficeFeature name="evidence"><WorkstreamEvidence locale={portalProfile.locale} timeZone={portalProfile.timeZone}/></OfficeFeature>
