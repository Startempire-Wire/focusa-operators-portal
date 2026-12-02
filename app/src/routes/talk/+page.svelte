<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import LiveChat from '$lib/voice/components/LiveChat.svelte';
</script>
<svelte:head><title>Talk · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy · Private assistant" title="Talk to Lucy" subtitle="Your conversations are saved on the server so you can continue where you left off." />
<LiveChat />
