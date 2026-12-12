<script lang="ts">
 import {onMount} from 'svelte';
 import {createPortalNotificationQueue,notificationPreferences} from '../../../../shared/portal-notifications.mjs';
 import type {NotificationEvent,NotificationPreferences} from './display.svelte';
 let {events=[],preferences=notificationPreferences(),technicalAuthorized=false,timeZone,preview=0}:{events?:NotificationEvent[];preferences?:NotificationPreferences;technicalAuthorized?:boolean;timeZone:string;preview?:number}=$props();
 const queue=$derived(createPortalNotificationQueue({timeZone,technicalAuthorized}));
 type Toast={key:string;event:NotificationEvent;expiresAt:number};
 let mounted=$state(false),toasts=$state<Toast[]>([]),polite=$state(''),urgent=$state(''),example=$state<Toast|null>(null);
 let hovered=false,focused=false,lastPreview=0;
 function update(){const now=Date.now(),added=queue.ingest(events,preferences,now) as Toast[];toasts=queue.current(now) as Toast[];const last=added.at(-1);if(last){const important=last.event.category==='failure'&&last.event.severity==='urgent';polite=important?'':last.event.summary;urgent=important?last.event.summary:'';}}
 $effect(()=>{if(mounted){events;preferences;update();}});
 $effect(()=>{if(mounted&&preview!==lastPreview){lastPreview=preview;example={key:'preview',event:{schema:'preview',id:'preview',sequence:0,kind:'work.completed',category:'completion',audience:'business',title:'Preview · Ready to review',summary:'Example: Your report is ready to review.',severity:'important',href:'/work',observedAt:new Date().toISOString(),recordedAt:new Date().toISOString(),verified:true,acknowledgedAt:null},expiresAt:Date.now()+preferences.durationSeconds*1000};polite='Notification preview. Example: Your report is ready to review.';}});
 onMount(()=>{queue.ingest(events,preferences,Date.now());mounted=true;let previous=Date.now();const timer=setInterval(()=>{const now=Date.now();if(hovered||focused){queue.delay(now-previous);if(example)example={...example,expiresAt:example.expiresAt+now-previous};}previous=now;toasts=queue.current(now) as Toast[];if(example&&example.expiresAt<=now)example=null;},250);return()=>{clearInterval(timer);queue.clear();};});
 function dismiss(key:string){if(key==='preview')example=null;else{queue.dismiss(key);toasts=queue.current(Date.now()) as Toast[];}}
 const shown=$derived([...toasts,...example?[example]:[]].slice(-3));
</script>

<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{polite}</div>
<div class="sr-only" role="alert" aria-atomic="true">{urgent}</div>
{#if shown.length}
  <section class="toast-center" class:top={preferences.placement==='top'} aria-label="Temporary business updates"
    onmouseenter={() => hovered = true} onmouseleave={() => hovered = false}
    onfocusin={() => focused = true} onfocusout={(event) => focused = !!event.relatedTarget && event.currentTarget.contains(event.relatedTarget as Node)}>
    {#each shown as toast (toast.key)}
      <article class:critical={toast.event.category === 'failure' && toast.event.severity === 'urgent'}>
        <div class="heading"><strong>{toast.event.title}</strong><button type="button" onclick={() => dismiss(toast.key)} aria-label={`Dismiss update: ${toast.event.summary}`}>×</button></div>
        <p>{toast.event.summary}</p>
        {#if toast.key!=='preview'}<a href={toast.event.href}>Review work <span aria-hidden="true">→</span></a>{:else}<small>Preview only · no work was started.</small>{/if}
      </article>
    {/each}
    <span class="note">Dismissing only hides this update.</span>
  </section>
{/if}

<style>
  .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
  .toast-center{position:fixed;z-index:18;right:max(1rem,env(safe-area-inset-right));bottom:calc(var(--notification-bottom-offset, 5rem) + env(safe-area-inset-bottom));width:min(24rem,calc(100vw - 2rem - env(safe-area-inset-left) - env(safe-area-inset-right)));max-height:calc(100dvh - var(--notification-bottom-offset, 5rem) - env(safe-area-inset-bottom) - env(safe-area-inset-top) - 2rem);overflow:auto;display:grid;gap:.6rem;color:var(--text);font-family:var(--font-sans);pointer-events:auto}
  .toast-center.top{bottom:auto;top:calc(1rem + env(safe-area-inset-top));max-height:min(40dvh,24rem)}
  article{padding:.75rem 1rem;border:1px solid var(--border);border-radius:.9rem;background:var(--surface);box-shadow:0 4px 18px color-mix(in srgb,var(--text) 12%,transparent);animation:appear .15s ease-out;overflow-wrap:anywhere}
  article.critical{border-inline-start:4px solid var(--error)}.heading{display:flex;align-items:center;justify-content:space-between;gap:.5rem}strong{font-size:1rem}button{min-width:44px;min-height:44px;border:1px solid var(--border);border-radius:.6rem;background:var(--surface-alt);color:var(--text);font:inherit;font-size:1.4rem;cursor:pointer}p{margin:.35rem 0;line-height:1.45}small,.note{color:var(--muted);font-size:.8rem}.note{padding:.25rem .5rem;background:var(--surface);border-radius:.5rem}a{display:inline-flex;align-items:center;min-height:44px;color:var(--accent);font-weight:700}button:focus-visible,a:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
  @keyframes appear{from{opacity:0}to{opacity:1}}@media(prefers-reduced-motion:reduce){article{animation:none}}
  @media(max-width:600px){.toast-center{right:max(.75rem,env(safe-area-inset-right));width:calc(100vw - 1.5rem - env(safe-area-inset-left) - env(safe-area-inset-right))}}
</style>
