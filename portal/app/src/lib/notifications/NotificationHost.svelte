<script lang="ts">
 import {onMount} from 'svelte';
 import {portalProfile} from '$lib/portal/installation';
 import ToastCenter from './ToastCenter.svelte';
 import type {NotificationDisplay,NotificationEvent} from './display.svelte';
 let {display,localEvents=[]}:{display:NotificationDisplay;localEvents?:NotificationEvent[]}=$props();
 const allEvents=$derived([...display.events,...localEvents]);
 onMount(()=>display.start());
</script>
{#if display.ready}{#key display.scope+':'+display.generation}<ToastCenter events={allEvents} preferences={display.preferences} technicalAuthorized={display.technicalAuthorized} timeZone={portalProfile.timeZone} preview={display.preview}/>{/key}{/if}
