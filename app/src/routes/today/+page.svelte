<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Today · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy" title="Today" subtitle="Your conversations, recorded actions, tracked work, and current service checks." />
<SystemView view="today" />
