<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import { brand } from '$lib/brand';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Activity · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName} title="Conversation activity" subtitle="Recorded messages and reply status from your actual conversations." />
<SystemView view="activity" />
