<script lang="ts">
 import {getContext} from 'svelte';
 import {notificationPreferences} from '../../../../shared/portal-notifications.mjs';
 import {NOTIFICATION_DISPLAY,type NotificationDisplay,type NotificationPreferences} from './display.svelte';
 const display=getContext<NotificationDisplay>(NOTIFICATION_DISPLAY);
 const p=$derived(display.preferences);
 function change(patch:Partial<NotificationPreferences>){void display.change({...p,...patch});}
</script>

<section aria-label="Business update settings" class="settings">
  <h2>Business updates</h2>
  <p>Important work updates, ready-to-review results, and decisions that need you. Routine technical details stay with your agents.</p>
  {#if !display.ready}<p role="status">{display.message||'Checking your saved notification settings…'}</p>{/if}
  {#if display.message&&display.ready}<p role="status">{display.message}</p>{/if}
  {#if display.pending}<button onclick={()=>display.reconcile()} disabled={display.busy}>Check original change</button>{/if}
  <fieldset class="display-options" disabled={!display.ready||display.busy||!!display.pending}><legend class="sr-only">Notification choices</legend>
  <label><input type="checkbox" checked={p.enabled} onchange={(e) => change({ enabled: e.currentTarget.checked })} />Show temporary updates</label>
  <fieldset><legend>Which updates</legend>
    <label><input type="checkbox" checked={p.categories.progress} onchange={(e)=>change({categories:{...p.categories,progress:e.currentTarget.checked}})}/>Meaningful work progress</label>
    <label><input type="checkbox" checked={p.categories.decision} onchange={(e) => change({ categories: { ...p.categories, decision: e.currentTarget.checked } })} />Decisions needed</label>
    <label><input type="checkbox" checked={p.categories.failure} onchange={(e) => change({ categories: { ...p.categories, failure: e.currentTarget.checked } })} />Work that needs attention</label>
    <label><input type="checkbox" checked={p.categories.completion} onchange={(e) => change({ categories: { ...p.categories, completion: e.currentTarget.checked } })} />Verified results ready to review</label>
  </fieldset>
  <fieldset><legend>Quiet hours · office time</legend>
    <label><input type="checkbox" checked={p.quietEnabled} onchange={(e) => change({ quietEnabled: e.currentTarget.checked })} />Pause updates during quiet hours</label>
    <div class="range"><label>From<input type="time" value={p.quietStart} onchange={(e) => change({ quietStart: e.currentTarget.value })} /></label><label>Until<input type="time" value={p.quietEnd} onchange={(e) => change({ quietEnd: e.currentTarget.value })} /></label></div>
    <p>Can span midnight. Equal times mean no pause. Hidden updates do not replay later.</p>
  </fieldset>
  <label class="duration">Show for (seconds)<input type="number" min="5" max="30" step="1" value={p.durationSeconds} onchange={(e) => change({ durationSeconds: e.currentTarget.valueAsNumber })} /></label>
  <p>5–30 seconds. Updates stay visible while hovered or focused.</p>
  <label>Where updates appear<select value={p.placement} onchange={(event)=>change({placement:event.currentTarget.value as 'top'|'bottom'})}><option value="bottom">Bottom</option><option value="top">Top</option></select></label>
  {#if display.technicalAuthorized}<details><summary>Agent and developer view</summary><p>Technical capacity and optimization updates are separate from everyday business updates.</p><label><input type="checkbox" checked={p.technicalMode} onchange={(event)=>change({technicalMode:event.currentTarget.checked,categories:{...p.categories,technical:event.currentTarget.checked}})}/>Show agent diagnostics in this account</label></details>{/if}
  <p>Updates are visual only. Motion follows your device’s reduced-motion setting.</p>
  <button type="button" onclick={() => display.change(notificationPreferences())}>Restore defaults</button>
  <button type="button" onclick={()=>display.showPreview()}>Preview an update</button>
  </fieldset>
  <p>These choices are saved for your account in this office. Hiding an update does not approve or complete work.</p>
</section>

<style>
 .display-options{border:0;padding:0;margin:0}.display-options:disabled{opacity:.7}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}select{font:inherit;min-height:44px;max-width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:.5rem;padding:.4rem}summary{min-height:44px;cursor:pointer;align-content:center}

  .settings{max-width:42rem;padding:clamp(1rem,3vw,1.5rem);border:1px solid var(--border);border-radius:1rem;background:var(--surface);color:var(--text);font-family:var(--font-sans);overflow-wrap:anywhere}h2{margin:0;font-size:1.4rem}p{color:var(--muted);font-size:1rem;line-height:1.5}fieldset{min-width:0;margin:1rem 0;padding:.75rem;border:1px solid var(--border);border-radius:.7rem}legend{font-weight:700;padding:0 .3rem}label{display:flex;align-items:center;gap:.75rem;min-height:44px;padding:.25rem 0;cursor:pointer}input[type=checkbox]{width:44px;height:44px;flex:0 0 auto;accent-color:var(--accent)}input:not([type=checkbox]){min-height:44px;min-width:0;max-width:100%;padding:.5rem;border:1px solid var(--border);border-radius:.5rem;background:var(--surface-alt);color:var(--text);font:inherit}.range{display:flex;flex-wrap:wrap;gap:1rem}.range label{flex:1 1 10rem;min-width:0;flex-direction:column;align-items:flex-start}.range input{width:100%}.duration{flex-wrap:wrap}.duration input{width:6rem}button{min-height:44px;padding:.6rem 1rem;border:1px solid var(--border);border-radius:.6rem;background:var(--surface-alt);color:var(--text);font:inherit;cursor:pointer}input:focus-visible,button:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
  @container page (max-width:24rem) { fieldset { padding:.5rem; } .range { display:grid;grid-template-columns:minmax(0,1fr); } }

 @media(max-width:767px){
  :global(html[data-density="compact"]) .settings{padding:.75rem}
  :global(html[data-density="compact"]) fieldset{margin:.65rem 0;padding:.55rem}
  :global(html[data-density="compact"]) label{gap:.55rem;min-height:44px}
  input[type=checkbox]{width:20px;height:20px;min-height:20px;flex:0 0 20px}
  :global(html[data-density="compact"]) .range{gap:.6rem}
 }
</style>
