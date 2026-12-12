<script lang="ts">
 import {portalProfile} from '$lib/portal/installation';
 import {DEFAULT_CONTENT} from '../../../../shared/portal-presentation.mjs';
 const content=$derived(portalProfile.content??DEFAULT_CONTENT);
</script>
<svelte:head><title>Help · {portalProfile.businessName}</title></svelte:head>
<section class="help-page"><h1>{content.helpTitle||DEFAULT_CONTENT.helpTitle}</h1><p class="body">{content.helpBody||DEFAULT_CONTENT.helpBody}</p><div class="actions"><a href="/talk">Ask {portalProfile.assistantName} →</a><a href="/guide">Open your everyday guide →</a></div>{#if content.contactEmail||content.contactPhone}<section aria-label="Contact this business"><h2>Contact {portalProfile.businessName}</h2>{#if content.contactEmail}<p><a href={'mailto:'+content.contactEmail}>{content.contactEmail}</a></p>{/if}{#if content.contactPhone}<p><a href={'tel:'+content.contactPhone.replace(/[^+\d]/g,'')}>{content.contactPhone}</a></p>{/if}</section>{/if}</section>
<style>.help-page{max-width:55rem;background:var(--surface);padding:clamp(1rem,3vw,2rem);border:1px solid var(--border);border-radius:1rem}.body{font-size:1.1rem;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}.actions{display:flex;flex-wrap:wrap;gap:1rem}a{display:inline-flex;align-items:center;min-height:44px;color:var(--accent)}h1{font-size:clamp(1.6rem,4vw,2.4rem)}h2{font-size:1.25rem;margin-top:2rem}a:focus-visible{outline:2px solid var(--focus);outline-offset:3px}</style>
