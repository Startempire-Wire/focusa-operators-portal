<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { brand } from '$lib/brand';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Settings · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName} title="System and sources" subtitle="Current service checks, signed-in identity, and data provenance." />
<SystemView view="settings" />
