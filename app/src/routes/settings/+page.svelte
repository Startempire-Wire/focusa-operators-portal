<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
  import SystemView from '$lib/system/SystemView.svelte';
</script>
<svelte:head><title>Settings · SimplyLucy</title></svelte:head>
<PageHeader eyebrow="SimplyLucy" title="System and sources" subtitle="Current service checks, signed-in identity, and data provenance." />
<SystemView view="settings" />
