<script lang="ts">
 import{untrack,onMount}from'svelte';
 import{insightAudience,type InsightAudienceContext}from'./insight-audience';
 import BusinessCardHeading from './BusinessCardHeading.svelte';
 import*as Card from'$lib/components/ui/card/index.js';
 import SourceLink from'../links/SourceLink.svelte';
 import{Flag,BriefcaseBusiness,CalendarDays,Wallet,ArrowRight,ScanEye,Sparkles,Clock3,ChevronDown,GripVertical}from'@lucide/svelte';
 import type{BusinessInsightGroup,InsightGroupId}from'./business-insights';
 import{insightDate,insightRecordedDate,insightSourceLabel,insightEvidenceLabel,insightTone,insightHref,unconfirmedCompletion}from'./business-insights';
 let{group,editing=false,title,locale='en-US',timeZone='UTC',approvedLinkOrigins=[],initialLimit,mobileLimit,recordsHref,recordsLabel='Open related records',audience='business',installationId,responsibilityBindings={},recoveryRead=null}:{group:BusinessInsightGroup;editing?:boolean;title?:string;locale?:string;timeZone?:string;approvedLinkOrigins?:readonly string[];initialLimit?:number;mobileLimit?:number;recordsHref?:string;recordsLabel?:string;audience?:'business'|'operator';installationId?:string;responsibilityBindings?:Record<string,NonNullable<InsightAudienceContext['binding']>>;recoveryRead?:InsightAudienceContext['recovery']}=$props();
 const icons:Record<InsightGroupId,typeof Flag>={decisions:Flag,'follow-through':BriefcaseBusiness,agenda:CalendarDays,money:Wallet,changes:Sparkles,review:ScanEye};
 const Icon=$derived(icons[group.id]??ScanEye);
 let added=$state(0),previousGroup=untrack(()=>group.id);
 let phonePreview=$state(false);
 onMount(()=>{const phone=matchMedia('(max-width:1023px)');const update=()=>{if(phonePreview!==phone.matches)added=0;phonePreview=phone.matches;};update();phone.addEventListener('change',update);return()=>phone.removeEventListener('change',update);});
 const validLimit=(value:number|undefined,fallback:number)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=1&&value<=20?value:fallback;
 const step=$derived(phonePreview?validLimit(mobileLimit,1):validLimit(initialLimit,3));
 const shown=$derived(Math.min(group.rows.length,step+added));
 const visibleRows=$derived(group.rows.slice(0,shown));
 const remaining=$derived(group.rows.length-shown);
 const recordsLink=$derived(insightHref(recordsHref,approvedLinkOrigins));
 $effect(()=>{if(group.id!==previousGroup){previousGroup=group.id;added=0;}});
 const date=(value:string|null|undefined)=>insightDate(value,locale,timeZone);
</script>
<Card.Root class="business-insight-card">
 <BusinessCardHeading compactDescription={phonePreview} title={title||group.title} description={group.purpose} icon={Icon}>{#snippet actions()}{#if editing}<button class="widget-drag-handle" type="button" aria-label={'Drag '+(title||group.title)+' card. Move buttons are available below.'}><GripVertical size={20} aria-hidden="true"/></button>{/if}{/snippet}</BusinessCardHeading>
 <Card.Content class={phonePreview?'insight-content phone-preview':'insight-content'}>
  {#if group.rows.length}
   <ol class="insight-list" aria-label={group.title}>
    {#each visibleRows as row,index(row.id)}
     {@const display=insightAudience(row,{audience,installationId,binding:responsibilityBindings[row.id],recovery:recoveryRead})}
     <li class="insight-row">
      {#if row.business}<p class="business-context">{row.business}</p>{/if}
      <div class="row-heading"><h3>{row.title}</h3><span class="row-state" data-tone={insightTone(row)}>{display.stateLabel}</span></div>
      {#if row.money?.display}<div class="recorded-amount"><strong>{row.money.display}</strong><span>{row.money.meaning}</span></div>{/if}
      {#if !row.money&&row.recordedAmount}<p class="recorded-amount-note">Amount in the record: {row.recordedAmount}</p>{/if}
      {#if row.detail&&!phonePreview}<p class="row-detail">{row.detail}</p>{/if}
      {#if unconfirmedCompletion(row)}<p class="completion-note">This is a reported status. The business result is not confirmed.</p>{/if}
      {#if row.priority?.reasons?.length&&!phonePreview}<p class="priority-reason">{row.priority.reasons[0]}</p>{/if}
      <div class="record-dates">
       {#each row.dates?.filter(entry=>entry.kind==='calendar-entry'&&entry.precision==='instant')??[] as entry}<p class="row-date"><CalendarDays size={15} aria-hidden="true"/><span>Calendar entry starts: <time datetime={entry.value}>{date(entry.value)}</time></span></p>{/each}
       {#if row.priority?.dueAt&&row.priority.dueBasis}<p class="row-date"><CalendarDays size={15} aria-hidden="true"/><span>{row.priority.dueBasis==='verified'?'Due':'Date noted'}: <time datetime={row.priority.dueAt}>{row.priority.dueBasis==='recorded'?insightRecordedDate(row.priority.dueAt,locale):date(row.priority.dueAt)}</time>{row.priority.dueBasis==='recorded'?' · not independently confirmed; time not confirmed':''}</span></p>{/if}
      </div>
      {#if display.nextHeading}<div class="next-step"><ArrowRight size={16} aria-hidden="true"/><div><p class="next-label">{display.nextHeading}{display.nextActor?' · '+display.nextActor:''}</p>{#if display.nextStep}<p>{display.nextStep}</p>{/if}{#if display.operatorFollowUp}<p class="follow-up-state">{display.operatorFollowUp.label}{display.operatorFollowUp.receiptAt?' · '+date(display.operatorFollowUp.receiptAt):''}</p>{/if}</div></div>{/if}
      {#if row.links?.length}<div class="insight-links">{#each row.links as link}{@const href=insightHref(link.href,approvedLinkOrigins)}{#if href}<SourceLink {href} label={phonePreview?link.label.replace(/^Open /,''):link.label} mediaType={link.mediaType} fileName={link.fileName} service={link.service}/>{:else}<span class="unlinked-source">{link.label}</span>{/if}{/each}</div>{/if}
      <details class="row-source"><summary>{phonePreview?'Details & source':'Why this is here & source'}<ChevronDown size={14} aria-hidden="true"/></summary><div class="source-content">{#if phonePreview&&index===0}<p>About this view: {group.purpose}</p>{/if}{#if phonePreview&&row.detail}<p class="row-detail">{row.detail}</p>{/if}
       {#if row.priority?.reasons?.length}<ul>{#each row.priority.reasons as reason}<li>{reason}</li>{/each}</ul>{:else}<p>No priority reason is recorded.</p>{/if}
       <p>Original status: {display.original.stateLabel}</p>
       {#if display.original.nextActor}<p>Recorded responsibility: {display.original.nextActor}</p>{/if}
       <p>{insightEvidenceLabel(row.evidence?.basis)} · {insightSourceLabel(row.sourceStatus)}</p>
       <p>Source date: {date(row.sourceDate)}</p><p>Last checked: {date(row.checkedAt)}</p>
       {#if row.evidence?.businessOutcomeVerified}<p class="verified-result">Business result verified.</p>{/if}
      </div></details>
     </li>
    {/each}
   </ol>
   {#if group.rows.length>step}<div class="row-preview-controls"><p>Showing {shown} of {group.rows.length} saved matters in this view.</p><div>{#if remaining}<button type="button" onclick={()=>{added+=phonePreview?3:step;}}>Show {Math.min(phonePreview?3:step,remaining)} more<span class="sr-only"> saved matters</span><ChevronDown size={15} aria-hidden="true"/></button>{/if}{#if added>0}<button type="button" class="collapse-rows" onclick={()=>{added=0;}}>Show fewer</button>{/if}</div></div>{/if}
   {#if recordsLink}<div class="all-records"><SourceLink href={recordsLink} label={recordsLabel}/></div>{/if}
  {:else}<p class="empty-insight">{group.emptyMessage||'There is no checked update to show here yet. This does not mean no work is needed.'}</p>{/if}
 </Card.Content>
 {#if !phonePreview}<Card.Footer class="insight-footer"><Clock3 size={14} aria-hidden="true"/><p><span>{insightSourceLabel(group.sourceStatus)}</span><span>Source date: {date(group.sourceDate)}</span><span>Last checked: {date(group.checkedAt)}</span></p></Card.Footer>{/if}
</Card.Root>
<style>
 .widget-drag-handle{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--border);border-radius:.5rem;background:var(--surface);color:var(--muted);cursor:grab;touch-action:none}.widget-drag-handle:focus-visible{outline:2px solid var(--focus);outline-offset:3px}

 :global(.business-insight-card){padding:0!important;gap:0!important;min-height:0;height:auto;overflow:visible;display:flex;flex-direction:column;border:1px solid var(--border);border-radius:var(--business-card-radius,.85rem);background:var(--surface);color:var(--text);box-shadow:0 2px 8px color-mix(in srgb,var(--text) 3%,transparent)}

 :global(.insight-content){padding:0 var(--card-pad,1.25rem)!important;min-height:0;overflow:visible;flex:none}.insight-list{list-style:none;margin:0;padding:0}.insight-row{padding:var(--card-pad,1.25rem) 0;min-width:0}.insight-row+.insight-row{border-top:1px solid var(--border)}.business-context{margin:0 0 .35rem;font-size:.8rem;font-weight:650;color:var(--muted)}.row-heading{display:flex;align-items:flex-start;gap:.6rem;justify-content:space-between;flex-wrap:wrap}.row-heading h3{margin:0;flex:1 1 12rem;min-width:0;font-size:calc(var(--body-size,1rem) * 1.04)!important;line-height:1.5;font-weight:700;letter-spacing:-.012em}.row-state{display:inline-flex;align-items:center;min-height:26px;border:1px solid var(--border);border-radius:999px;padding:.2rem .55rem;font-size:calc(var(--body-size,1rem) * .75);font-weight:650;line-height:1.4;color:var(--muted);background:var(--surface-alt)}.row-state[data-tone='warning']{color:var(--warning);background:var(--warning-bg);border-color:color-mix(in srgb,var(--warning) 25%,transparent)}.row-state[data-tone='positive']{color:var(--success);background:color-mix(in srgb,var(--success) 8%,var(--surface));border-color:color-mix(in srgb,var(--success) 25%,transparent)}.row-state[data-tone='info']{color:var(--accent);background:var(--accent-bg);border-color:color-mix(in srgb,var(--accent) 25%,transparent)}
 .record-dates{display:flex;flex-wrap:wrap;gap:0 .75rem}.record-dates:empty{display:none}
 .recorded-amount{display:flex;flex-direction:column;gap:.2rem;margin:.65rem 0 0;min-width:0}.recorded-amount strong{font-size:calc(var(--body-size,1rem) * 1.35);font-weight:700;font-variant-numeric:tabular-nums;line-height:1.4;overflow-wrap:anywhere}.recorded-amount span{color:var(--muted);font-size:.8rem;line-height:1.6}
 .recorded-amount-note{font-size:calc(var(--body-size,1rem)*.85);color:var(--muted);line-height:1.6;margin:.6rem 0 0}.follow-up-state{font-size:.8rem;color:var(--muted);margin-top:.35rem!important}
 .row-detail{margin:.55rem 0 0;font-size:var(--body-size,1rem);line-height:var(--reading-line,1.65);white-space:pre-wrap;overflow-wrap:anywhere;max-width:75ch}.priority-reason{margin:.55rem 0 0;max-width:75ch;color:var(--muted);font-size:calc(var(--body-size,1rem) * .88);line-height:1.6}.completion-note{padding:.6rem .75rem;border-left:2px solid var(--warning);background:var(--warning-bg);color:var(--warning);font-size:.85rem;line-height:1.6}.row-date{display:flex;align-items:flex-start;gap:.4rem;font-size:calc(var(--body-size,1rem) * .86);line-height:1.6;color:var(--muted);margin:.6rem 0 0}.row-date :global(svg){flex-shrink:0;margin-top:.2rem}
 .next-step{display:flex;gap:.5rem;align-items:flex-start;padding:calc(var(--card-pad,1.25rem) * .6);margin:.7rem 0 0;border-radius:.6rem;background:var(--surface-alt);font-size:calc(var(--body-size,1rem) * .9);line-height:1.6}.next-step>:global(svg){flex-shrink:0;color:var(--accent);margin-top:.2rem}.next-step p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.next-step .next-label{font-size:.8rem;font-weight:700;color:var(--muted);margin-bottom:.15rem}
 .row-preview-controls{padding:.2rem 0 var(--card-pad,1.25rem);border-top:1px solid var(--border)}.row-preview-controls p{margin:.6rem 0 .3rem;color:var(--muted);font-size:.8rem;line-height:1.6}.row-preview-controls>div{display:flex;flex-wrap:wrap;gap:.35rem .75rem}.row-preview-controls button{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;padding:.4rem 0;border:0;background:transparent;color:var(--accent);font:inherit;font-size:.88rem;font-weight:650;cursor:pointer}.row-preview-controls .collapse-rows{color:var(--muted);font-weight:500}.all-records{padding:0 0 var(--card-pad,1.25rem);font-size:.87rem}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
 .insight-links{display:flex;align-items:center;flex-wrap:wrap;gap:.15rem .8rem;margin:.35rem 0 0}.insight-links :global(a){display:inline-flex;align-items:center;gap:.3rem;min-height:44px;color:var(--accent);font-size:.87rem;text-decoration:none}.insight-links :global(a:hover){text-decoration:underline}.unlinked-source{color:var(--muted);font-size:.85rem}.row-source{margin-top:.35rem}.row-source summary{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;color:var(--muted);font-size:.8rem;cursor:pointer}.row-source[open] summary :global(svg){transform:rotate(180deg)}.source-content{padding:.1rem 0 .3rem;font-size:.85rem;line-height:1.65;color:var(--muted)}.source-content p{margin:.2rem 0}.source-content ul{padding-left:1.1rem;margin:.1rem 0 .7rem}.source-content .verified-result{color:var(--success);font-weight:650}
 :global(.insight-footer){display:flex;align-items:flex-start;gap:.4rem;padding:calc(var(--card-pad,1.25rem) * .65) var(--card-pad,1.25rem)!important;border-top:1px solid var(--border);border-radius:0 0 var(--business-card-radius,.85rem) var(--business-card-radius,.85rem);color:var(--muted);background:var(--surface-alt);font-size:.75rem;line-height:1.6}:global(.insight-footer > svg){margin-top:.2rem;flex-shrink:0}:global(.insight-footer) p{display:flex;flex-wrap:wrap;gap:.15rem .8rem;margin:0}.empty-insight{font-size:var(--body-size,1rem);line-height:var(--reading-line,1.65);padding:var(--card-pad,1.25rem) 0;margin:0;max-width:65ch}:is(button,summary):focus-visible{outline:2px solid var(--focus);outline-offset:3px}
 @media(max-width:1023px){
  /* Overview navigation is one footer, in both densities; all source rows stay
     available. Density must not add three stacked blocks before the next card. */
  :global(.insight-content.phone-preview){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:.6rem}
  :global(.phone-preview)>.insight-list{grid-column:1 / -1}
  :global(.phone-preview)>.row-preview-controls{grid-column:1;display:flex;align-items:center;padding:0;min-width:0}
  :global(.phone-preview)>.row-preview-controls p{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  :global(.phone-preview)>.all-records{grid-column:2;display:flex;align-items:center;padding:0;min-width:0}
  :global(.phone-preview)>.all-records :global(a){min-height:44px;line-height:1.35}
  :global(.phone-preview) .insight-row{display:flex;flex-wrap:wrap;column-gap:.6rem;padding:.65rem 0}
  :global(.phone-preview) .insight-row>:not(.insight-links):not(.row-source){flex-basis:100%;width:100%;min-width:0}
  :global(.phone-preview) .insight-links{flex:1;min-width:0}
  :global(.phone-preview) .row-source{flex:0 1 auto;min-width:0}
  :global(.phone-preview) .row-source[open]{flex-basis:100%}
  :global(.phone-preview) .next-step .next-label{display:inline}
  :global(.phone-preview) .next-step .next-label::after{content:': '}
  :global(.phone-preview) .next-step .next-label+p{display:inline}
  :global(.phone-preview) .next-step{padding:.25rem 0 .25rem .5rem;background:transparent;border-radius:0;line-height:1.5}
 }
 @media(max-width:480px){.row-heading h3{flex-basis:100%}.row-state{max-width:100%}}
</style>
