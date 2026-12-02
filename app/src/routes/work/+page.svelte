<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Work · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy" title="Tracked work" subtitle="Actual issues, ownership, priorities, and recorded status from Beads." />
<SystemView view="work" />
