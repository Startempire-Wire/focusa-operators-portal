<script lang="ts">import ConnectedBoard from'$lib/widgets/ConnectedBoard.svelte';import{portalProfile}from'$lib/portal/installation';</script>
<svelte:head><title>Office preview · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<p class="preview-note">Office preview · Your current records are shown. Layout changes are off here. <a href="/today" data-sveltekit-reload>Return to your office →</a></p>
<ConnectedBoard readOnly/>
<style>.preview-note{font-size:.85rem;line-height:1.6;padding:.75rem 1rem;background:var(--accent-bg);border:1px solid var(--border);border-radius:.7rem;color:var(--muted)}a{color:var(--accent);display:inline-flex;min-height:44px;align-items:center}</style>
