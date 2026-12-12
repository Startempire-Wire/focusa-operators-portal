<script lang="ts">
 import {getContext,onMount} from 'svelte';
 import {MessageCircle} from '@lucide/svelte';
 import {GLOBAL_UTILITIES,type GlobalUtilityActions} from './context';
 let {assistantName='Your assistant'}:{assistantName?:string}=$props();
 const utilities=getContext<GlobalUtilityActions|undefined>(GLOBAL_UTILITIES);
 // Visiting Talk is an explicit open, never a message or microphone request.
 onMount(()=>utilities?.openChat());
</script>
<section class="talk-launcher"><MessageCircle size={26} aria-hidden="true"/><h1>Talk with {assistantName}</h1><p>Your conversation stays in the small window while you move around your office. Minimize it to keep reading; your draft stays there.</p>{#if utilities}<button onclick={()=>utilities.openChat()}>Open conversation</button>{:else}<p role="status">The conversation window is not available here. Nothing has been sent.</p>{/if}</section>
<style>.talk-launcher{max-width:42rem;padding:var(--card-pad);border:1px solid var(--border);border-radius:var(--business-card-radius);background:var(--surface);color:var(--text)}h1{font-size:1.5rem}p{line-height:1.65;max-width:60ch}button{min-height:44px;padding:.6rem .9rem;color:var(--on-accent);background:var(--accent);border:0;border-radius:.6rem;font:inherit;cursor:pointer}</style>
