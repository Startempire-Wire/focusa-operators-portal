<script lang="ts">
 import{Link2}from'@lucide/svelte';
 import CalendarSettings from'$lib/portal/CalendarSettings.svelte';
 let{compact=false}=$props<{compact?:boolean}>();
</script>
{#if compact}<details><summary><Link2 size={17} aria-hidden="true"/> Share meeting link</summary><div class="share-tools"><CalendarSettings mode="share"/></div></details>{:else}<CalendarSettings mode="share"/>{/if}
<style>summary{min-height:44px;display:flex;align-items:center;gap:.4rem;cursor:pointer;font-weight:650}.share-tools{padding:.75rem 0;min-width:0}</style>
