<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { brand } from '$lib/brand';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Work · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName} title="Tracked work" subtitle="Actual issues, ownership, priorities, and recorded status from Beads." />
<SystemView view="work" />
