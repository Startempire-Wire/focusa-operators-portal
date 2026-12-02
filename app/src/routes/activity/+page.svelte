<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Activity · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy" title="Conversation activity" subtitle="Recorded messages and reply status from your actual conversations." />
<SystemView view="activity" />
