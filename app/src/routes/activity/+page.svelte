<script lang="ts">
  import PageHeader from '$lib/shell/PageHeader.svelte';
</script>

<PageHeader eyebrow="Private preview" title="Activity" subtitle="SvelteKit PWA shell route for Focusa Portal. This page is scaffold-only and uses no live backend or private data yet." />

<section class="panel">
  <h2>Activity foundation</h2>
  <p>This route is reserved for the Focusa Portal PWA implementation slice. Domain models, mock stores, OpenClaw adapters, voice, notifications, and deployment will land in separate coordinated tasks.</p>
</section>

<style>
  .panel { border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.055); border-radius: 1.4rem; padding: 1.25rem; max-width: 62rem; box-shadow: 0 24px 80px rgba(0,0,0,.24); }
  h2 { margin: 0 0 .65rem; }
  p { margin: 0; color: #b8c5d8; line-height: 1.55; }
</style>
