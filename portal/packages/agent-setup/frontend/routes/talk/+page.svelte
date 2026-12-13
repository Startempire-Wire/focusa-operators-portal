<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import OfficeFeature from '$lib/portal/OfficeFeature.svelte';
 import TalkLauncher from '$lib/utilities/TalkLauncher.svelte';
</script>
<svelte:head><title>Talk with {portalProfile.assistantName}</title></svelte:head>
<OfficeFeature name="chat">
 <TalkLauncher assistantName={portalProfile.assistantName}/>
</OfficeFeature>
