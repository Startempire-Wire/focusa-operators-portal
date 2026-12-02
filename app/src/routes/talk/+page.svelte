<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import LiveChat from '$lib/voice/components/LiveChat.svelte';
  import { brand } from '$lib/brand';
</script>
<svelte:head><title>Talk · {$brand.shortName}</title></svelte:head>
<PageHeader eyebrow={$brand.shortName + ' · Private assistant'} title={$brand.assistantName ? `Talk to ${$brand.assistantName}` : 'Talk'} subtitle="Your conversations are saved on the server so you can continue where you left off." />
<LiveChat />
