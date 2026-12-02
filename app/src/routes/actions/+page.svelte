<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { brand } from '$lib/brand';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Actions · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName} title="Action Inbox" subtitle="Requests recorded on the server for your signed-in operator." />
<SystemView view="actions" />
