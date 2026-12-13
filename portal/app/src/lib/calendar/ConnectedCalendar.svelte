<script lang="ts">
 import{onMount,tick}from'svelte';
 import{CalendarDays,ArrowUpRight,ArrowRight,RefreshCw,MapPin,List,LayoutGrid,ChevronRight,ChevronLeft}from'@lucide/svelte';
 import SourceBadge from'$lib/links/SourceBadge.svelte';
 import{calendarDisplay,bindCalendarDisplay,listenCalendarDisplay}from'./display-preferences.svelte';
 import{portalProfile}from'$lib/portal/installation';
 import{calendarSnapshot,calendarHref,upcomingEvents,calendarDate,calendarTime,type CalendarSnapshot}from'./presentation';
 let{compact=false}:{compact?:boolean}=$props();
 let snapshot=$state.raw<CalendarSnapshot|null>(null),loading=$state(true),busy=$state(false),error=$state(''),clock=$state(Date.now()),focused=$state(false),deferred:CalendarSnapshot|null=null;
 let selectedView=$state<'list'|'grid'|null>(null);
 const view=$derived(selectedView??calendarDisplay.defaultView);
 const viewOrder=$derived(calendarDisplay.firstView==='grid'?['grid','list'] as const:['list','grid'] as const);
 let listOffset=$state(0),listRevision=$state(0),listHistory=$state<number[]>([]),listDirection=$state<'next'|'previous'>('next');
 function nextList(){if(events.length<=4)return;listHistory.push(listStart);listDirection='next';listOffset=(listStart+4)%events.length;listRevision++;}
 async function previousList(){const prior=listHistory.pop();if(prior===undefined)return;listDirection='previous';listOffset=prior;listRevision++;if(!listHistory.length){await tick();document.getElementById(listId)?.closest('.calendar-surface')?.querySelector<HTMLButtonElement>('.quick-next')?.focus();}}
 function chooseView(value:'list'|'grid'){selectedView=value;}
 let disposed=false,controller:AbortController,activeScope='';
 const timeZone=$derived(portalProfile.timeZone||snapshot?.source.timeZone||'UTC');
 const events=$derived(upcomingEvents(snapshot?.events??[],clock,timeZone,snapshot?.source.timeZone??timeZone));
 const listStart=$derived(events.length?listOffset%events.length:0);
 const visible=$derived(compact&&view==='list'?Array.from({length:Math.min(4,events.length)},(_,index)=>events[(listStart+index)%events.length]):events);
 const listId=$props.id();
 // Keep the calendar's own scroll area independent of the page and navigation.
 let strip=$state<HTMLOListElement>(),stripWidth=$state(0),firstCard=$state(0),pageSize=$state(1);
 function measureStrip(){
  if(!strip||!compact||view!=='grid')return;
  const first=strip.children[0] as HTMLElement|undefined,second=strip.children[1] as HTMLElement|undefined;
  const stride=first&&second?Math.abs(second.offsetLeft-first.offsetLeft):strip.clientWidth;
  if(!stride)return;
  pageSize=Math.max(1,Math.round(strip.clientWidth/stride));
  firstCard=Math.max(0,Math.min(Math.round(Math.abs(strip.scrollLeft)/stride),events.length-pageSize));
 }
 $effect(()=>{if(compact&&view==='grid'&&stripWidth&&events.length&&strip)measureStrip();});
 function moveStrip(direction:1|-1){
  if(!strip)return;
  const index=Math.max(0,Math.min(events.length-pageSize,firstCard+direction*pageSize));
  const target=strip.children[index] as HTMLElement|undefined;
  if(target)strip.scrollTo({left:target.offsetLeft-(strip.children[0] as HTMLElement).offsetLeft,behavior:'instant'});
  measureStrip();
 }
 const source=$derived(snapshot?.source);
 const notSelected=$derived(source?.configurationState==='not-selected');
 const old=$derived(!!error||source?.state==='stale'||!!source?.checkedAt&&clock-Date.parse(source.checkedAt)>300000);
 const sourceLabel=$derived(old?'Earlier calendar information':source?.state==='partial'?'Calendar checked · partial window':source?.state==='current'?'Calendar checked':'Calendar unavailable');
 function apply(value:CalendarSnapshot){if(activeScope!==value.saveScope){activeScope=value.saveScope;snapshot=null;deferred=null;selectedView=null;listOffset=0;listRevision=0;listHistory=[];listDirection='next';}bindCalendarDisplay(value.saveScope);if(focused&&snapshot){deferred=value;return;}snapshot=value;}
 async function refresh(){
  if(busy||disposed)return;busy=true;if(!focused)clock=Date.now();
  try{
   const r=await fetch('/api/chat/calendar',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
   if(!r.ok){if(r.status===401||r.status===403){snapshot=null;deferred=null;}throw Error(r.status===401?'Sign in to view your calendar.':r.status===403?'This calendar is not available for this account.':'The calendar could not be refreshed. Your operating partner needs to check the source.');}
   if(!r.headers.get('content-type')?.includes('json'))throw Error('Sign in to view your calendar.');
   const value=calendarSnapshot(await r.json());if(disposed)return;apply(value);error='';
  }catch(e){if(!disposed&&!controller.signal.aborted)error=(e as Error).message;}finally{if(!disposed){busy=false;loading=false;}}
 }
 onMount(()=>{const stopDisplay=listenCalendarDisplay();controller=new AbortController();void refresh();const update=()=>{if(!focused)clock=Date.now();if(!document.hidden)void refresh();};window.addEventListener('portal:live-update',update);document.addEventListener('visibilitychange',update);return()=>{stopDisplay();disposed=true;controller.abort();window.removeEventListener('portal:live-update',update);document.removeEventListener('visibilitychange',update);};});
 function blur(event:FocusEvent){if((event.currentTarget as HTMLElement).contains(event.relatedTarget as Node))return;focused=false;clock=Date.now();if(deferred){if(deferred.saveScope===activeScope&&snapshot?.saveScope===activeScope)snapshot=deferred;deferred=null;}}
 const checked=(value:string)=>{try{return new Intl.DateTimeFormat(portalProfile.locale,{timeZone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));}catch{return 'Time unavailable';}};
</script>

<section class:compact class:list-view={view==='list'} class:grid-view={view==='grid'} class="calendar-surface" aria-label={compact?'Next calendar events':'Calendar events'} onfocusin={()=>focused=true} onfocusout={blur}>
 <header class="calendar-heading">
  <div class="heading-copy"><CalendarDays size={20} aria-hidden="true"/><div><svelte:element this={compact?'h2':'h1'} class="calendar-title">{compact?'Coming up':'Your calendar'}</svelte:element><p>{compact?'Your next scheduled events.':'Upcoming events from your connected calendar.'}</p></div></div>
  {#if compact}<div class="calendar-actions"><a class="calendar-link" href="/calendar" aria-label="View full calendar">Full calendar <ArrowRight size={16} aria-hidden="true"/></a></div>{:else}<button class="refresh" type="button" onclick={()=>void refresh()} disabled={busy}><RefreshCw size={16} aria-hidden="true"/>{busy?'Checking…':'Refresh'}</button>{/if}
 </header>
 <div class="view-switcher" role="group" aria-label="Calendar view">{#each viewOrder as option}<button type="button" data-calendar-view={option} aria-pressed={view===option} onclick={()=>chooseView(option)}>{#if option==='grid'}<LayoutGrid size={17} aria-hidden="true"/>Grid{:else}<List size={17} aria-hidden="true"/>List{/if}</button>{/each}
  {#if compact&&view==='grid'&&events.length>pageSize}
   <div class="quick-list-navigation" role="group" aria-label="Quick calendar navigation">
    <button type="button" class="quick-previous" aria-label="Show previous calendar events" aria-controls={listId} disabled={firstCard===0} onclick={()=>moveStrip(-1)}><ChevronLeft size={17} aria-hidden="true"/></button>
    <button type="button" class="quick-next" aria-label="Show next calendar events" aria-controls={listId} disabled={firstCard+pageSize>=events.length} onclick={()=>moveStrip(1)}><ChevronRight size={17} aria-hidden="true"/></button>
   </div>
  {:else if compact&&view==='list'&&events.length>4}<div class="quick-list-navigation" role="group" aria-label="Quick calendar navigation">{#if listHistory.length}<button type="button" class="quick-previous" aria-label="Show previous four calendar events" aria-controls={listId} onclick={previousList}><ChevronLeft size={17} aria-hidden="true"/></button>{/if}<button type="button" class="quick-next" aria-label="Show next four calendar events" aria-controls={listId} onclick={nextList}><ChevronRight size={17} aria-hidden="true"/></button></div>{/if}</div>
 {#if loading}<p class="calendar-notice" role="status">Checking your calendar…</p>
 {:else}
  {#if error}<p class="calendar-notice warning" role="status">{error}{snapshot?.events.length?' Earlier entries remain below; they may have changed.':''}</p>{/if}
  {#if notSelected}<p class="calendar-notice" role="status">No calendars selected. <a class="calendar-link" href="/settings?section=connections">Choose calendars in Settings</a></p>
  {:else if source?.state==='unavailable'}<p class="calendar-notice" role="status">Calendar events are not available yet. Your operating partner needs to check the connection.</p>{/if}
  {#if source?.state==='stale'&&!error}<p class="calendar-notice warning" role="status">The latest source check did not finish. These earlier entries may have changed; your operating partner needs to check the connection.</p>{/if}
  {#if visible.length}
   {#key compact&&view==='list'?listRevision:-1}
   <ol class="calendar-events" bind:this={strip} bind:clientWidth={stripWidth} onscroll={measureStrip} style={compact&&view==='list'?'--quick-list-shift: '+(listDirection==='previous'?'-12px':'12px'):undefined} id={listId}>
    {#each visible as event(event.id)}
     <li class="calendar-event">
      <div class="event-provenance"><SourceBadge provider={event.provider??source?.provider}/><p class="event-date">{calendarDate(event.start,portalProfile.locale,timeZone,event.allDay)}</p></div>
      <h3 title={event.title}>{#if calendarHref(event.href)}<a class="event-title-link" href={calendarHref(event.href)!} target="_blank" rel="noopener noreferrer">{event.title} <ArrowUpRight size={14} aria-hidden="true"/><span class="sr-only"> (new tab)</span></a>{:else}{event.title}{/if}</h3>
      <p class="event-time">{calendarTime(event,portalProfile.locale,timeZone)}{#if event.status==='tentative'} <span class="event-state">· Tentative</span>{/if}</p>
      {#if !compact&&view==='list'&&event.location}<p class="event-location" title={event.location}><MapPin size={14} aria-hidden="true"/>{event.location}</p>{/if}

     </li>
    {/each}
   </ol>
   {/key}
   {#if compact&&view==='list'}<span class="sr-only" role="status">Showing {visible.length} events starting at event {listStart+1} of {events.length}.</span>{/if}

  {:else if source&&source.state!=='unavailable'&&!error}
   <p class="calendar-notice">{old?'No upcoming entries remain in the earlier calendar snapshot. A fresh source check is needed.':source.hasMore?'No upcoming events are visible in this partial calendar window. More entries may exist.':'No upcoming events were returned for the checked calendar window.'}</p>
  {/if}
  {#if source&&source.state!=='unavailable'}
   <footer class="calendar-source">{#if compact}<SourceBadge provider={source?.provider}/><span role="status">{#if view==='grid'&&events.length}{firstCard+1}–{Math.min(events.length,firstCard+pageSize)}{:else}{visible.length}{/if} of {events.length} · {old?'Earlier':source.state==='partial'?'Partial window':'Checked'}{#if source.checkedAt} · <time datetime={source.checkedAt} title={checked(source.checkedAt)}>{new Intl.DateTimeFormat(portalProfile.locale,{timeZone,hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(source.checkedAt))}</time>{/if}</span><span class="sr-only">Times: {timeZone}. {sourceLabel}{source.checkedAt?' · '+checked(source.checkedAt):''}</span>{:else}{#if view==='list'}<SourceBadge provider={source?.provider}/>{/if}<span>{sourceLabel}{source.checkedAt?' · '+checked(source.checkedAt):''}</span><span>Times: {timeZone}{#if compact} · {#if view==='list'}{'Showing '+visible.length+' of '}{/if}{events.length} {events.length===1?'event':'events'} available{/if}</span>{/if}</footer>
   {#if !compact}<p class="coverage">{source.coverage} Window: {calendarDate(source.windowStart,portalProfile.locale,timeZone)} – {calendarDate(source.windowEnd,portalProfile.locale,timeZone)}.{source.hasMore?' Additional entries were not included.':''} Calendar entries do not by themselves confirm attendance.</p>{/if}
  {/if}
 {/if}
</section>

<style>
 .calendar-surface{min-width:0;margin:0 0 clamp(1rem,2vw,1.5rem);padding:clamp(.85rem,2vw,1.25rem);border:1px solid var(--border);border-radius:var(--radius,1rem);background:var(--surface);color:var(--text)}
 .calendar-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:.65rem;flex-wrap:wrap}.heading-copy{display:flex;align-items:flex-start;gap:.6rem;min-width:0}.heading-copy> :global(svg){margin-top:.15rem;flex:none;color:var(--accent)}.calendar-title{font-size:clamp(1.1rem,1.8vw,1.35rem);font-weight:700;line-height:1.25;margin:0}h3{font-size:1rem;line-height:1.4;font-weight:650;overflow-wrap:anywhere;margin:.2rem 0}.heading-copy p{font-size:.85rem;color:var(--muted);margin:.25rem 0 0;line-height:1.4}
 .calendar-link,.refresh{display:inline-flex;align-items:center;gap:.35rem;min-height:44px;color:var(--link,var(--accent));font-size:.85rem;font-weight:600;text-decoration:underline;text-underline-offset:3px}.calendar-link{margin-top:-.5rem}.refresh{border:1px solid var(--border);border-radius:.6rem;background:var(--surface);padding:.5rem .75rem;color:var(--text);font:inherit;cursor:pointer}.refresh:disabled{opacity:.65;cursor:default}a:focus-visible,button:focus-visible{outline:2px solid var(--focus,var(--accent));outline-offset:3px}
 .calendar-events{display:grid;grid-template-columns:1fr;list-style:none;padding:0;margin:.85rem 0 0;gap:0}.calendar-event{min-width:0;padding:.8rem 0;border-top:1px solid var(--border)}.event-date{font-size:.8rem;line-height:1.4;font-weight:650;color:var(--accent);margin:0}.event-time,.event-location{font-size:.88rem;line-height:1.5;margin:.2rem 0 0;overflow-wrap:anywhere}.event-location{display:flex;gap:.3rem;align-items:flex-start;color:var(--muted)}.event-location :global(svg){flex:none;margin-top:.2rem}.event-state{color:var(--muted)}.calendar-source{display:flex;flex-wrap:wrap;gap:.25rem .75rem;border-top:1px solid var(--border);padding-top:.7rem;font-size:.75rem;line-height:1.5;color:var(--muted)}.calendar-notice,.coverage{font-size:.86rem;line-height:1.6;margin:.7rem 0;color:var(--muted);overflow-wrap:anywhere}.warning{color:var(--text);border-left:3px solid var(--accent);padding-left:.65rem}.coverage{font-size:.78rem;margin-bottom:0}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
 .event-provenance{display:flex;align-items:center;justify-content:space-between;gap:.35rem .65rem;flex-wrap:wrap;margin-bottom:.35rem}
 .compact .calendar-events{display:grid;grid-auto-flow:column;grid-auto-columns:clamp(13.5rem,76vw,20rem);grid-template-columns:none;gap:.75rem;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scroll-padding-inline:.1rem;padding:.15rem .1rem .6rem;margin-top:.85rem;max-width:100%;-webkit-overflow-scrolling:touch}
 .compact .calendar-event{scroll-snap-align:start;border:1px solid var(--border);border-radius:.75rem;background:var(--surface-alt,var(--surface));padding:.85rem;min-height:10.5rem;display:flex;flex-direction:column;min-width:0}
 .compact .calendar-event h3{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;margin:.35rem 0;max-width:100%}.compact .event-time{margin-bottom:.35rem}
 @media(min-width:768px){.compact .calendar-events{grid-auto-columns:clamp(15rem,28vw,21rem)}.calendar-surface:not(.compact) .calendar-events{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 1.5rem}}
 @media(min-width:1200px){.calendar-surface:not(.compact) .calendar-events{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:767px){.compact .heading-copy p{display:none}.compact .calendar-source{font-size:.72rem}.compact .calendar-heading{align-items:center}}
/* The homepage is an agenda strip, not a second dashboard. */
 .calendar-surface.compact{width:100%;max-width:100%;padding:.4rem .65rem .5rem;margin-bottom:.65rem}
 .compact .calendar-heading{align-items:center;flex-wrap:nowrap;gap:.25rem}
 .compact .heading-copy{align-items:center;gap:.35rem}.compact .heading-copy> :global(svg){display:none}
 .compact .calendar-title{font-size:1rem;white-space:nowrap}.compact .heading-copy p{display:none}
 .calendar-actions{display:flex;align-items:center;gap:.25rem;flex:none}
 .compact .calendar-link{margin:0;font-size:.8rem;min-height:44px}
 .compact .calendar-events{grid-auto-columns:clamp(12rem,66vw,17rem);gap:.5rem;margin:.15rem 0 .4rem;padding:.1rem .1rem .3rem;scrollbar-width:none}
 .compact .calendar-events::-webkit-scrollbar{display:none}
 .compact .calendar-event{padding:.5rem .6rem;min-height:0;justify-content:flex-start;border-radius:.5rem}
 .compact .event-provenance{gap:.3rem;margin:0 0 .15rem;flex-wrap:nowrap}
 .compact .event-provenance :global(.source-badge){font-size:.65rem}
 .compact .event-date{font-size:.7rem;white-space:nowrap}
 .compact .calendar-event h3{font-size:.88rem;line-height:1.35;margin:.1rem 0;min-height:2.7em}
 .event-title-link{display:block;min-height:44px;color:var(--text);text-decoration:none}.event-title-link:hover{text-decoration:underline}.event-title-link :global(svg){display:inline;vertical-align:middle}
 .compact .event-time{font-size:.78rem;line-height:1.4;margin:.15rem 0 0}
 .compact .calendar-source{padding-top:.35rem;font-size:.67rem;line-height:1.4;gap:.1rem .5rem}
 @media(min-width:768px){.compact .calendar-events{grid-auto-columns:clamp(13rem,23vw,18rem)}}
/* Explicit user-selected modes: compact multi-row grid or single-column list. */
 .view-switcher{display:flex;gap:.2rem;margin:.3rem 0;max-width:100%}
 .view-switcher button{display:inline-flex;align-items:center;justify-content:center;gap:.35rem;min-height:44px;padding:.4rem .75rem;border:1px solid var(--border);border-radius:.5rem;background:var(--surface);color:var(--text);font:inherit;font-size:.85rem;cursor:pointer}
 .view-switcher button[aria-pressed="true"]{background:var(--accent);color:var(--on-accent,#fff);border-color:var(--accent);font-weight:700}
 .calendar-surface.list-view .calendar-events{display:grid;grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:minmax(0,1fr);gap:0;overflow:visible;scroll-snap-type:none;width:100%;min-width:0;contain:inline-size}
 .calendar-surface.list-view .calendar-event{display:block;aspect-ratio:auto;min-height:0;border:0;border-top:1px solid var(--border);border-radius:0;padding:.6rem 0;background:transparent}
 .calendar-surface.list-view .calendar-event h3{display:block;min-height:0;overflow:visible;-webkit-line-clamp:unset;line-clamp:unset}
 .calendar-surface.list-view .event-provenance{justify-content:flex-start;flex-wrap:wrap}
 /* Grid is a real multi-row layout, including narrow phones. */
 .calendar-surface.grid-view .calendar-events{display:grid;grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem;overflow:visible;scroll-snap-type:none;width:100%;min-width:0;contain:inline-size}
 .calendar-surface.grid-view .calendar-event{display:flex;flex-direction:column;justify-content:flex-start;aspect-ratio:auto;min-height:8.5rem;min-width:0;border:1px solid var(--border);border-radius:.5rem;padding:.5rem;background:var(--surface-alt,var(--surface))}
 .calendar-surface.grid-view .event-provenance{align-items:flex-start;justify-content:flex-start;flex-wrap:wrap;gap:.15rem;line-height:1.3;margin:0 0 .2rem}
 .calendar-surface.grid-view .event-provenance :global(.source-badge){font-size:.65rem}
 .calendar-surface.grid-view .event-date{font-size:.7rem;white-space:normal}
 .calendar-surface.grid-view .calendar-event h3{font-size:.85rem;line-height:1.35;min-height:0;margin:.15rem 0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
 .calendar-surface.grid-view .event-time{font-size:.75rem;line-height:1.4;margin:.15rem 0 0}
 .calendar-surface.grid-view .event-title-link{min-height:44px}
 @media(min-width:600px){.calendar-surface.grid-view .calendar-events{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(min-width:1100px){.calendar-surface.grid-view .calendar-events{grid-template-columns:repeat(4,minmax(0,1fr))}}
 /* Keep all grid events in a single touch-scrollable row. Bound its intrinsic size. */
 .calendar-events,.calendar-event,.event-title-link{position:relative}
 .calendar-surface.compact{min-width:0;contain:inline-size;box-sizing:border-box}
 .calendar-surface.compact.grid-view .calendar-events{
  display:grid;grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:calc((100% - .5rem)/2);
  min-width:0;width:100%;max-width:100%;padding:0;box-sizing:border-box;contain:inline-size;
  overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding-inline:0
 }
 .calendar-surface.compact.grid-view .event-title-link:focus-visible{outline-offset:0}
 .quick-list-navigation button:disabled{opacity:.4;cursor:default}
 @media(min-width:600px){.calendar-surface.compact.grid-view .calendar-events{grid-auto-columns:calc((100% - 1rem)/3)}}
 @media(min-width:1100px){.calendar-surface.compact.grid-view .calendar-events{grid-auto-columns:calc((100% - 1.5rem)/4)}}
 /* Shared compact List items; only the homepage bounds the event count. */
 .calendar-surface.list-view .calendar-events{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 .5rem;margin-top:.15rem}
 .calendar-surface.list-view .calendar-event{position:relative;min-height:44px;padding:.25rem .2rem;border-top:1px solid var(--border)}
 .calendar-surface.list-view .event-provenance{margin:0;gap:0;display:block}
 .calendar-surface.list-view .event-date{font-size:.65rem;line-height:1.25;white-space:normal}
 .calendar-surface.list-view .calendar-event h3{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;max-height:2.5em;overflow:hidden;min-height:0;font-size:.78rem;line-height:1.25;margin:.1rem 0}
 .calendar-surface.list-view .event-title-link{min-height:0}
 .calendar-surface.list-view .event-title-link::after{content:"";position:absolute;inset:0}
 .calendar-surface.list-view .event-time{font-size:.7rem;line-height:1.3;margin:.1rem 0 0}
 .calendar-surface.list-view .calendar-source :global(.source-badge){font-size:.65rem}
 .quick-list-navigation{display:flex;margin-left:auto;gap:.1rem;flex:none}.view-switcher .quick-next,.view-switcher .quick-previous{min-width:44px;width:44px;height:44px;padding:0;flex:none}
 .compact.list-view .calendar-events{animation:quick-list-arrive 260ms cubic-bezier(.2,.7,.2,1)}
 @keyframes quick-list-arrive{from{opacity:0;transform:translateX(var(--quick-list-shift,12px))}to{opacity:1;transform:translateX(0)}}
 @media(prefers-reduced-motion:reduce){.compact.list-view .calendar-events{animation:none}}
 .calendar-surface.list-view .event-location{font-size:.7rem;line-height:1.3;margin:.1rem 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
 .calendar-surface.list-view .event-location :global(svg){display:inline;vertical-align:middle;margin:0 .2rem 0 0}
 .calendar-surface:is(.grid-view,.list-view) .calendar-event h3{
  display:block;line-clamp:unset;-webkit-line-clamp:unset;overflow:visible;max-height:none;overflow-wrap:anywhere
 }
 .calendar-surface .calendar-event .event-title-link{min-width:0;overflow-wrap:anywhere;white-space:normal;text-overflow:clip}
 .calendar-surface.list-view .calendar-events{grid-template-columns:minmax(0,1fr)}
 .calendar-surface.list-view .calendar-event .event-location{white-space:normal;overflow-wrap:anywhere}
 .calendar-surface.compact .calendar-event .event-provenance :global(.source-badge){display:none}
 .calendar-surface.compact .calendar-event{min-height:0}
 .calendar-surface.compact .calendar-event .event-date{font-size:.78rem}
 .calendar-surface.compact .calendar-source{font-size:.77rem;flex-wrap:wrap}
 .calendar-surface.compact .calendar-event .event-time{margin-top:auto}
 .view-switcher{flex-wrap:wrap}
 @media(max-width:380px){
  .calendar-surface.compact .view-switcher button:not(.quick-next,.quick-previous){padding-inline:.4rem;font-size:.875rem}
  .compact .calendar-heading{flex-wrap:wrap}
 }
</style>
