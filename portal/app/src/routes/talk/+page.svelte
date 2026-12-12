<script lang="ts">import{portalProfile}from'$lib/portal/installation';import TalkLauncher from'$lib/utilities/TalkLauncher.svelte';</script>
<svelte:head><title>Talk with {portalProfile.assistantName}</title></svelte:head><TalkLauncher assistantName={portalProfile.assistantName}/>
