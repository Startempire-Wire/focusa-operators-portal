<script lang="ts">
 import NetworkWorkspace from'$lib/admin/NetworkWorkspace.svelte';
 import{portalProfile}from'$lib/portal/installation';
</script>
<svelte:head><title>Network &amp; system · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<NetworkWorkspace locale={portalProfile.locale} timeZone={portalProfile.timeZone}/>
