<script lang="ts">import{portalProfile}from'$lib/portal/installation';import NetworkWorkspace from'$lib/admin/NetworkWorkspace.svelte';</script>
<svelte:head><title>Network &amp; system · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<NetworkWorkspace locale={portalProfile.locale} timeZone={portalProfile.timeZone}/>
