<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { brand } from '$lib/brand';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Today · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName} title="Today" subtitle="Your conversations, recorded actions, tracked work, and current service checks." />
<SystemView view="today" />
