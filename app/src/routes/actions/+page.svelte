<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Actions · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy" title="Action Inbox" subtitle="Requests recorded on the server for your signed-in operator." />
<SystemView view="actions" />
