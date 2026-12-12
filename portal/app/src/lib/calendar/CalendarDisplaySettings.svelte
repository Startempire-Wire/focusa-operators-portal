<script lang="ts">
 import{onMount}from'svelte';
 import{calendarSnapshot}from'./presentation';
 import{calendarDisplay,bindCalendarDisplay,saveCalendarDisplay,listenCalendarDisplay,type CalendarView}from'./display-preferences.svelte';
 let ready=$state(false),error=$state(''),notice=$state('');
 onMount(()=>{let disposed=false;const abort=new AbortController(),stop=listenCalendarDisplay();
  void(async()=>{try{const r=await fetch('/api/chat/calendar',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(12000)])});if(!r.ok)throw Error('Calendar display choices are not available for this sign-in yet.');const value=calendarSnapshot(await r.json());if(disposed)return;bindCalendarDisplay(value.saveScope);ready=true;}catch(e){if(!disposed)error=(e as Error).message;}})();
  return()=>{disposed=true;abort.abort();stop();};});
 function choose(kind:'defaultView'|'firstView',value:string){if(value!=='grid'&&value!=='list')return;const saved=saveCalendarDisplay({[kind]:value as CalendarView});notice=saved?'Calendar display choices saved for this sign-in in this browser.':'Applied for this tab. Browser storage is unavailable, so this choice may not survive reopening.';}
</script>
<section class="calendar-display-settings" aria-label="Calendar display preferences"><h3>Calendar display</h3><p>Choose your starting view and button order. These choices apply to this sign-in in this browser, not to the whole business.</p>
 {#if error}<p role="status">{error}</p>{/if}
 <fieldset disabled={!ready}><label for="calendar-default-view">Default calendar view</label><select id="calendar-default-view" value={calendarDisplay.defaultView} onchange={e=>choose('defaultView',e.currentTarget.value)}><option value="grid">Grid</option><option value="list">List</option></select>
 <label for="calendar-first-view">First view button</label><select id="calendar-first-view" value={calendarDisplay.firstView} onchange={e=>choose('firstView',e.currentTarget.value)}><option value="grid">Grid first</option><option value="list">List first</option></select></fieldset>
 {#if notice}<p role="status">{notice}</p>{/if}
</section>
<style>.calendar-display-settings{margin-top:1rem;border-top:1px solid var(--border);padding-top:1rem}h3{font-size:1rem;margin:0 0 .4rem}p{font-size:.85rem;line-height:1.5;color:var(--muted)}fieldset{display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem;border:0;padding:0;margin:.6rem 0}label{font-size:.85rem;font-weight:600}select{min-height:44px;max-width:24rem;width:100%;font-size:16px;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:.5rem;padding:.5rem}select:focus-visible{outline:2px solid var(--focus,var(--accent));outline-offset:3px}</style>
