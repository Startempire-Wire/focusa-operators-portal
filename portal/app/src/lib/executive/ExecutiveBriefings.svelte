<script lang="ts">
 import {reportLines} from './reportTypography';
 import {RefreshCw,Clock3,X,ChevronRight,FileText} from '@lucide/svelte';
 import {browser} from '$app/environment';
 import {Dialog} from 'bits-ui';
 import {goto} from '$app/navigation';
 import {portalProfile} from '$lib/portal/installation';
 import {onMount} from 'svelte';
 import {page} from '$app/stores';
 import {createReportReadSession,type ReportReadSession,type SavedReport as Report} from './reportReadSession';
 let reports=$state<Report[]>([]),selected=$state<(Report&{text:string})|null>(null),busy=$state(true),error=$state(''),filter=$state('all'),total=$state(0),omitted=$state(0);
 let version=0,refreshVersion=0,mounted=false,lifetime:AbortController;
 // Preserve opaque lifecycle identity; deep Svelte proxies break revocation guards.
 let session=$state.raw<ReportReadSession|null>(null),lastReadId=$state('');
 const current=(held:ReportReadSession)=>mounted&&session===held&&held.isActive();
 const reportId=$derived(browser?($page.url.searchParams.get('report')??''):'');
 function openReport(event:MouseEvent,id:string){if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();lastReadId=id;void goto('/briefings?report='+id,{noScroll:true,keepFocus:true});}
 function closeReport(){if(reportId)lastReadId=reportId;void goto('/briefings',{replaceState:true,noScroll:true,keepFocus:true});}
 function returnFocus(event:Event){event.preventDefault();requestAnimationFrame(()=>{const target=document.getElementById('report-link-'+lastReadId)??document.querySelector<HTMLSelectElement>('.reports .tools select');target?.focus({preventScroll:true});});}
 const date=(s:string)=>new Intl.DateTimeFormat(portalProfile.locale,{timeZone:portalProfile.timeZone,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(s));
 const readerTitles:Record<string,string>={morning:'Morning brief',weekly:'Weekly report',weekend:'Weekend report'};
 const label:Record<string,string>={morning:'☀️ Morning',weekly:'🗓️ Weekly',weekend:'🌿 Weekend'};
 const visible=$derived(reports.filter(r=>filter==='all'||r.kind===filter));
 function clearPrivate(){const old=session;session=null;version++;refreshVersion++;reports=[];selected=null;total=0;omitted=0;busy=false;old?.dispose();}
 async function load(id:string){
  if(!mounted)return;const v=++version;busy=true;selected=null;error='';const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);let held=session;
  try{
   if(!held){let created:ReportReadSession|undefined;created=await createReportReadSession({signal:lifetime.signal,onRevoke:()=>{if(created&&session===created){clearPrivate();error='The signed-in account changed or could not be verified. Reopen reports; the original email copies are unchanged.';}}});if(!mounted||v!==version){created.dispose();return;}session=created;held=created;}
   const list=await held.list(controller.signal);if(v!==version||!current(held))return;reports=list.reports;total=list.total;omitted=list.omitted;
   if(id){if(!/^[a-f0-9]{32}$/.test(id))throw Error('That report link is not available. Choose a report below.');const detail=await held.body(id,controller.signal);if(v!==version||!current(held))return;selected=detail;}
  }catch(e){if(mounted&&v===version)error=e instanceof Error?e.message:'Reports could not be checked.';}finally{clearTimeout(timer);if(mounted&&v===version)busy=false;}
 }
 async function updateList(){
  const held=session;if(busy||!held||!current(held))return;const v=version,u=++refreshVersion;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{const list=await held.list(controller.signal);if(v!==version||u!==refreshVersion||!current(held))return;reports=list.reports;total=list.total;omitted=list.omitted;}
  catch{if(v===version&&u===refreshVersion&&current(held))error='The latest report list could not be checked. Your open email copy is from the earlier read.';}finally{clearTimeout(timer);}
 }
 onMount(()=>{mounted=true;lifetime=new AbortController();const unsub=page.subscribe(p=>{void load(p.url.searchParams.get('report')??'');});const update=()=>{if(!document.hidden)void updateList();};window.addEventListener('portal:live-update',update);return ()=>{mounted=false;lifetime.abort();clearPrivate();unsub();window.removeEventListener('portal:live-update',update);};});
</script>
<svelte:head><title>Your reports · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<div class="reports">
 <header><h1>Your reports</h1><p class="intro">Your emailed briefs, ready when you are.</p></header>
 <div class="tools"><label><span class="sr-only">Report type</span><select bind:value={filter}><option value="all">All reports</option><option value="morning">Morning briefs</option><option value="weekly">Weekly reports</option><option value="weekend">Weekend reports</option></select></label><button class="report-refresh" aria-label={busy?'Checking reports':'Refresh reports'} onclick={()=>load(reportId)} disabled={busy}><RefreshCw size={18} aria-hidden="true"/></button></div>
 <details class="report-context"><summary><Clock3 size={15} aria-hidden="true"/>Saved reports · not live updates</summary><p>Each report is a dated snapshot, not today's live task list. Ask {portalProfile.assistantName} to check anything that may have changed.</p></details>
 {#if error&&!reportId}<p class="notice" role="alert">{error}</p>{/if}
 {#if busy&&!reportId}<p role="status">Opening your reports…</p>{/if}
 {#if omitted}<p class="notice">Some saved reports could not be checked. They are not shown as verified. Ask {portalProfile.assistantName} to check the originals.</p>{/if}
 <nav class="report-library" aria-label="Report dates">
 {#each visible as r(r.id)}<a class="report-date-link" id={'report-link-'+r.id} href={'/briefings?report='+r.id} onclick={event=>openReport(event,r.id)} aria-current={reportId===r.id?'page':undefined} aria-haspopup="dialog"><span class="report-kind">{label[r.kind]}</span><strong>{r.title}</strong><span class="report-link-footer"><time datetime={r.sentAt}>{date(r.sentAt)}</time><span class="read-cue">Read <ChevronRight size={16} aria-hidden="true"/></span></span></a>{/each}
 {#if !busy&&!error&&!visible.length}<div class="empty-reports"><FileText size={28} aria-hidden="true"/><h2>No saved reports in this view</h2><p>No readable saved reports were returned here. This is not a complete email check. Ask {portalProfile.assistantName} to find the report you need.</p></div>{/if}
 </nav>
 {#if total>reports.length}<p class="library-count">Showing the latest {reports.length} of {total} saved reports.</p>{/if}
</div>
<Dialog.Root open={!!reportId} onOpenChange={open=>{if(!open)closeReport();}}><Dialog.Portal>
 <Dialog.Overlay class="report-sheet-overlay"/>
 <Dialog.Content class="report-reader-sheet" onCloseAutoFocus={returnFocus}>
  <div class="reader-heading"><div><Dialog.Title class="reader-title">{selected?(readerTitles[selected.kind]??'Business report'):'Your report'}</Dialog.Title><Dialog.Description class="reader-description">Saved email copy · original report date</Dialog.Description></div><Dialog.Close class="reader-close" aria-label="Close report"><X size={22}/></Dialog.Close></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Focusable native scroll region supports keyboard reading.) -->
  <div class="report-sheet-scroll" role="region" tabindex="0" aria-label="Report text" aria-busy={busy}>
   {#if busy}<div class="reader-loading" role="status"><p>Opening the complete report…</p><span></span><span></span><span></span></div>
   {:else if error}<div class="reader-error" role="alert"><h2>This report could not open</h2><p>{error}</p><button onclick={()=>load(reportId)}>Try reading again</button></div>
   {:else if selected}<article class="reader-article"><p class="reader-date"><Clock3 size={15} aria-hidden="true"/><span>Sent <time datetime={selected.sentAt}>{date(selected.sentAt)}</time></span></p>{#if !selected.text.trimStart().startsWith(selected.title)}<h2>{selected.title}</h2>{/if}<p class="historical-note">Historical report · check the date before acting.</p><div class="report-body">{#each reportLines(selected.text) as line,i}{#if i>0}{"\n"}{/if}{#each line as run}{#if run.strong}<strong>{run.text}</strong>{:else}{run.text}{/if}{/each}{/each}</div><p class="reader-footnote">This is the full saved text; email pictures are not included. Reading does not send a reply, make a payment or file anything.</p></article>{/if}
  </div>
 </Dialog.Content>
</Dialog.Portal></Dialog.Root>
<style>
 .reports{max-width:54rem;margin-inline:auto;color:var(--text)}header{margin:0 0 1rem}h1{margin:0;line-height:1.2}.intro{font-size:.9rem;color:var(--muted);line-height:1.6;margin:.55rem 0 0}.tools{display:flex;align-items:center;gap:.6rem;margin:.8rem 0 .25rem}.tools label{flex:1;min-width:0}.tools select{width:100%;min-height:48px;border:1px solid var(--border);border-radius:12px;padding:.7rem .85rem;background:var(--surface);color:var(--text);font:inherit}.report-refresh{display:grid;place-items:center;flex:none;width:48px;height:48px;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);cursor:pointer}.report-context{margin-bottom:.75rem}.report-library{display:grid;gap:.7rem;overflow:visible;max-height:none}.report-date-link{display:flex;flex-direction:column;gap:.6rem;padding:1.1rem;border:1px solid var(--border);border-radius:16px;background:var(--surface);color:var(--text);text-decoration:none;box-shadow:0 3px 12px #00000003}.report-date-link:hover{border-color:var(--accent)}.report-kind{font-size:.75rem;color:var(--muted);font-weight:500}.report-date-link strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;font-size:1rem;font-weight:650;line-height:1.55;letter-spacing:-.015em}.report-link-footer{display:flex;align-items:center;justify-content:space-between;gap:.6rem;font-size:.75rem;color:var(--muted);line-height:1.5}.report-link-footer time{min-width:0}.read-cue{display:inline-flex;align-items:center;gap:.2rem;flex:none;color:var(--accent);font-weight:650}.library-count{font-size:.8125rem;color:var(--muted)}.notice{padding:1rem;border-left:2px solid var(--warning);background:var(--surface-alt);line-height:1.6}.empty-reports{padding:2rem 1.25rem;border:1px solid var(--border);border-radius:16px;background:var(--surface);line-height:1.65}.empty-reports :global(svg){color:var(--accent)}.empty-reports h2{font-size:1.1rem}.empty-reports p{color:var(--muted);font-size:.9rem}
 :global(.report-sheet-overlay){position:fixed;inset:0;z-index:80;background:#081b16a6;backdrop-filter:blur(4px)}
 :global(.report-reader-sheet){position:fixed;inset:auto 0 0;z-index:81;display:flex;flex-direction:column;width:100%;height:94dvh;max-height:calc(100dvh - env(safe-area-inset-top) - .75rem);background:var(--surface);color:var(--text);border:1px solid var(--border);border-bottom:0;border-radius:24px 24px 0 0;overflow:hidden;box-shadow:0 -12px 64px #0003}
 .reader-heading{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1.15rem .9rem;flex:none;border-bottom:1px solid var(--border)}.reader-heading>div{min-width:0}:global(.reader-title){font:700 1.1rem/1.4 var(--font-sans);letter-spacing:-.025em;margin:0}:global(.reader-description){font-size:.75rem;line-height:1.5;color:var(--muted);margin:.25rem 0 0}:global(.reader-close){display:grid;place-items:center;width:48px;height:48px;flex:none;border:1px solid var(--border);border-radius:50%;background:var(--surface-alt);color:var(--text);cursor:pointer}
 .report-sheet-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;scrollbar-color:var(--control-border) transparent;padding:1.25rem 1.25rem max(2rem,env(safe-area-inset-bottom))}.reader-article{max-width:65ch;margin-inline:auto}.reader-date{display:flex;gap:.4rem;align-items:center;color:var(--muted);font-size:.75rem;line-height:1.6;margin:0 0 .8rem}.reader-date :global(svg){flex:none}.reader-date>span{min-width:0;overflow-wrap:normal}.reader-article h2{font-size:1.35rem;line-height:1.4;letter-spacing:-.03em;margin:0 0 .85rem;overflow-wrap:anywhere}.historical-note{font-size:.8125rem;color:var(--muted);padding:.65rem .8rem;background:var(--surface-alt);border-radius:10px;margin:0 0 1.5rem}.report-body :global(strong){font-weight:700;font-variation-settings:normal}.report-body{white-space:pre-wrap;overflow-wrap:anywhere;font-size:1rem;line-height:1.75;color:var(--text)}.reader-footnote{font-size:.8rem;line-height:1.65;color:var(--muted);padding-top:1.5rem;margin-top:1.5rem;border-top:1px solid var(--border)}.reader-loading{padding:1rem 0;color:var(--muted);line-height:1.6}.reader-loading span{display:block;height:1rem;margin:1rem 0;background:var(--surface-alt);border-radius:.4rem}.reader-loading span:last-child{width:65%}.reader-error{line-height:1.65}.reader-error h2{font-size:1.2rem}.reader-error button{min-height:48px;padding:.6rem .9rem;border:0;border-radius:12px;background:var(--accent);color:var(--on-accent);font:inherit;cursor:pointer}
 :is(a,button,select):focus-visible,:global(.reader-close:focus-visible),.report-sheet-scroll:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
 @media(min-width:768px){:global(.report-reader-sheet){inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(60rem,calc(100vw - 3rem));height:88dvh;max-height:88dvh;border:1px solid var(--border);border-radius:22px}.report-sheet-scroll{padding:2rem 3rem}.report-library{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}}
 @media(prefers-reduced-motion:no-preference){:global(.report-reader-sheet[data-state=open]){animation:report-appear 170ms ease-out}@keyframes report-appear{from{opacity:.4;margin-bottom:-12px}to{opacity:1;margin-bottom:0}}}

 /* Compact phone reading keeps original dates, full report text and48px controls. */
 @media(max-width:767px){
  :global(html[data-density="compact"]) .report-library{gap:.5rem}
  :global(html[data-density="compact"]) .report-date-link{gap:.35rem;padding:.7rem .75rem;border-radius:.75rem}
  :global(html[data-density="compact"]) .report-date-link strong{line-height:1.45}
  :global(html[data-density="compact"]) .reader-heading{gap:.5rem;padding:.75rem .875rem}
  :global(html[data-density="compact"]) .report-sheet-scroll{padding:.875rem .875rem max(1rem,env(safe-area-inset-bottom))}
  :global(html[data-density="compact"]) .historical-note{padding:.5rem .6rem;margin-bottom:1rem}
  :global(html[data-density="compact"]) .reader-footnote{padding-top:1rem;margin-top:1rem}
 }
</style>
