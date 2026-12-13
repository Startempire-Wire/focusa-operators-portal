<script lang="ts">
 import {features} from '$lib/portal/features.svelte';
 import{isUnreviewedOperatorRecord}from'../../../../shared/business-record-audience.mjs';
 import {RefreshCw,Search,SlidersHorizontal} from '@lucide/svelte';
 import SourceLink from '$lib/links/SourceLink.svelte';
 import ExecutiveIcon from '$lib/shell/ExecutiveIcon.svelte';
 import {portalProfile} from '$lib/portal/installation';
 import WorkspaceWelcome from '$lib/portal/WorkspaceWelcome.svelte';
 import {onMount} from 'svelte';
 import OfficeRequestComposer from './OfficeRequestComposer.svelte';
 import {page as route} from '$app/stores';
 import {browser} from '$app/environment';
 import {createBusinessRequestSession,type BusinessRequestSession,type BusinessReply,type BusinessReference} from './businessRequests';
 import {VIEWS,UNBOUND,VIEW_LABELS,workViews,resolveView,viewRows,clientOrder,filterOfficeRows,contextualFacets,detailHref,homeFor,listBase,decodeRef,documentRef,truth,recordKindLabel,recordedTimingLabel,recordFilterState,type OfficeRow} from './officeViews';
 let {page='today',ref=''}=$props<{page?:string;ref?:string}>();
 type Source={id:string;label:string;state:string;message:string;checkedAt:string|null;expiresAt:string|null};
 type Row=OfficeRow&{business:string;title:string;summary:string;recordedStatus:string;amount:string;due:string;checkedAt:string|null;next:string;href:string|null;recordHref:string|null;sourceKey?:string;requestReference?:BusinessReference;manual?:boolean;qualification?:string};
 type View={revision:string;available:boolean;current:boolean;sourceCheckedAt:string|null;work:unknown[];documents:{title:string;href:string;business:string;modifiedAt:string|null;qualification:string}[];upcoming:{title:string;at:string;business:string;href:string|null;qualification:string;sourceCurrent:boolean}[];office?:{items:Row[];sources:Source[];coverage:string}};
 type Action={id:string;title:string;details:string;status:string;created_at:string};
 const tech=/\b(?:OpenClaw|Codex|Beads|MCP|Wrangler|Playwright|debug|engineering|developer|OAuth|gateway|schema|worktree|scheduler|sha256|gog|capability[ -]proof|integration[ -]test|P[0-4])\b|\/(?:home|srv|api)\/|\b[a-f0-9]{32,}\b/i;
 let data=$state<View|null>(null),actions=$state<Action[]>([]),loading=$state(true),busy=$state(false),error=$state(''),contextError=$state(''),query=$state(''),clock=$state(Date.now()),mounted=$state(false),lastOpened=$state(''),lastFocused=$state('');
 let detail=$state<HTMLElement|null>();
 let replies=$state<Record<string,BusinessReply>>({}),sending=$state<string[]>([]);
 // Opaque session identity must survive Svelte assignment without deep proxying.
 let requestSession=$state.raw<BusinessRequestSession|null>(null);let lifetime:AbortController;
 const businessReference=(key:string)=>{try{return requestSession?.businessReference(key)??null;}catch{return null;}};
 const currentSession=(session:BusinessRequestSession)=>mounted&&requestSession===session&&session.isActive();
 let filtersOpen=$state(false);
 let localNavigation=$state<HTMLElement>();
 $effect(()=>{if(!mounted||!localNavigation)return;void localView;const nav=localNavigation;const frame=requestAnimationFrame(()=>{const active=nav.querySelector<HTMLElement>('[aria-current="page"]');if(!active)return;const a=active.getBoundingClientRect(),n=nav.getBoundingClientRect();if(a.left<n.left)nav.scrollLeft+=a.left-n.left-8;else if(a.right>n.right)nav.scrollLeft+=a.right-n.right+8;});return()=>cancelAnimationFrame(frame);});
 let kindFilter=$state(''),stateFilter=$state(''),dueFilter=$state('');
 const workPage=$derived(page==='work'||page==='actions'||page==='requests'||page==='conversations');
 const viewKey=$derived(workPage?'work':page);
 const params=$derived(browser?$route.url.searchParams:new URLSearchParams());
 const DEFAULT_VIEW:Record<string,string>={work:'active',money:'bills',knowledge:'documents'};
 const resolved=$derived.by(()=>{const wanted=workPage&&page!=='work'?params.get('view')??'requests':params.get('view')??DEFAULT_VIEW[viewKey]??'';const base=resolveView(viewKey,wanted);if(viewKey!=='work')return base;if(allowedViews.includes(wanted))return {view:wanted,unbound:false,unknown:false};if(unboundViews.includes(wanted))return {view:wanted,unbound:true,unknown:false};return {view:allowedViews[0]??'active',unbound:false,unknown:!!wanted};});
 const localView=$derived(resolved.view);
 const items=$derived.by(()=>{const history=page==='activity'||page==='conversations'||localView==='history';const raw=(data?.office?.items??[]).filter(i=>history||!isUnreviewedOperatorRecord(i));const financial=new Set(raw.filter(i=>i.kind==='bill'||i.kind==='payment').map(i=>i.id));return raw.filter(i=>{if(i.kind==='bill'||i.kind==='payment')return true;const linked=i.kind==='request'?i.sourceKey?.replace(/^office-(?:check|handle)\//,''):null;if(linked&&financial.has(linked))return true;return !tech.test(i.title+' '+i.summary);});});
 const sourceDocs=$derived(((data?.documents??[]).filter(d=>!tech.test(d.title)).map(d=>({...d,ref:documentRef(d.href)})).filter(d=>!!d.ref).map(d=>({id:d.ref!,kind:'source_document',business:d.business,title:d.title,summary:d.qualification||'A link to an original file. Check the client and the work before using it.',status:'needs_verification',recordedStatus:'File updated '+(d.modifiedAt??'not recorded'),amount:'',due:'',dueAt:null,observedAt:d.modifiedAt,checkedAt:null,next:'Open the original file in its secure service. This page shows its name and date only.',href:d.href,recordHref:null} satisfies Row)) as Row[]));
 const sources=$derived(data?.office?.sources??[]);
 const clientSource=$derived(sources.find(s=>s.id==='client-service'));
 const registerSources=$derived(sources.filter(s=>s.id.startsWith('register-')));
 const clientBound=$derived((!!clientSource&&clientSource.state!=='unavailable')||registerSources.some(s=>s.state!=='unavailable'));
 const pages=$derived(viewKey==='work'?workViews(clientBound):{views:VIEWS[viewKey]??[],unbound:UNBOUND[viewKey]??[]});
 const allowedViews=$derived(pages.views);
 const unboundViews=$derived(pages.unbound);
 const sourceState=(s:Source)=>s.expiresAt&&Date.parse(s.expiresAt)<=clock&&['current','recorded','pending','updating'].includes(s.state)?'stale':s.state;
 const affectedSources=$derived(sources.filter(s=>['delayed','unavailable','paused','pending','updating'].includes(sourceState(s))));
 const olderSources=$derived(sources.filter(s=>sourceState(s)==='stale'));
 const manual=$derived((actions.filter(a=>!tech.test(a.title+' '+a.details)).map(a=>({id:'record/'+a.id,kind:'request',title:a.title,business:'Saved office request',summary:a.details,status:a.status,recordedStatus:a.status==='completed'?'Marked complete in office records':a.status==='cancelled'?'Cancelled in office records':a.status==='in_progress'?'Marked in progress':a.status==='blocked'?'Recorded as blocked':'Recorded for follow-through',amount:'',due:'',dueAt:null,observedAt:a.created_at,checkedAt:null,next:'Check this saved request against its original work. A manual status is not proof of the business result.',href:null,recordHref:null,manual:true} satisfies Row)) as Row[]));
 const requests=$derived([...items.filter(i=>i.kind==='request'),...manual]);
 const pool=$derived(([...items,...sourceDocs,...manual]) as Row[]);
 function searchText(value:string){return value.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase().trim();}
 let searchInput=$state<HTMLInputElement>();
 const needle=$derived(searchText(query));
 const replyKeyOf=(row:Row)=>{const r=original(row);return r?.sourceKey??(row.manual?row.id:row.kind==='request'?row.id:'office-check/'+row.id);};
 const replyFor=(row:OfficeRow)=>replies[replyKeyOf(row as Row)];
 const shortState=(row:OfficeRow)=>{const r=replyFor(row);return r?({queued:'working',working:'working',reply:'reply',failed:'failed',unknown:'unknown',unconfirmed:'unconfirmed'} as Record<string,string>)[r.state]:undefined;};
 const allRows=$derived(viewRows(page==='actions'||page==='requests'||page==='conversations'?'work':page,localView,pool,shortState,clock) as Row[]);
 // A long register list is ordered by recorded due date and capped, with the real total stated.
 const clientTotal=$derived(allRows.filter(r=>r.kind==='client').length);
 const rows=$derived(localView==='clients'?clientOrder(allRows).slice(0,40):allRows);
 const filterState=(i:OfficeRow)=>isUnreviewedOperatorRecord(i)?'unknown':recordFilterState(i,replyFor(i)?.state);
 const matchesQuery=(i:Row)=>!needle||searchText([i.title,i.business,i.recordedStatus,i.due,i.amount,status(i)].join(' ')).includes(needle);
 const currentFilters=$derived({kind:kindFilter,state:stateFilter,due:dueFilter});
 const visible=$derived(filterOfficeRows(rows,currentFilters,filterState,matchesQuery,clock));
 const anyFilter=$derived(!!needle||!!kindFilter||!!stateFilter||!!dueFilter);
 const facetSource=$derived((page==='search'?pool:rows) as Row[]);
 const facetFilterCount=$derived(Number(!!kindFilter)+Number(!!stateFilter)+Number(!!dueFilter));
 const visibleFacets=$derived(contextualFacets(facetSource,currentFilters,filterState,matchesQuery,clock));
 const hasDateFilter=$derived(page==='money'&&localView!=='payments'&&facetSource.some(i=>i.dueAt&&Number.isFinite(Date.parse(i.dueAt))));
 const showFilters=$derived(!resolved.unbound&&(facetFilterCount>0||visibleFacets.kinds.length>0||visibleFacets.states.length>0||hasDateFilter));
 const recordRef=$derived(decodeRef(ref||(params.get('item')??'')));
 const selected=$derived(recordRef?pool.find(i=>i.id===recordRef)??null:null);
 const heldReference=$derived(recordRef?(data?.office?.items??[]).find(i=>i.id===recordRef&&isUnreviewedOperatorRecord(i))??null:null);
 // Every record has one canonical home, so a deep link from Office, Activity or Search lands on the same view.
 const viewOf=(i:Row):string=>i.kind==='source_document'?'documents':i.kind==='client'?'clients':i.kind==='bill'?'bills':i.kind==='payment'?'payments':i.kind==='document'?'incoming':i.kind==='request'?'requests':'';
 const base=$derived(selected?(isUnreviewedOperatorRecord(selected)?'/conversations':homeFor(selected)):(browser?listBase($route.url.pathname):`/${viewKey}`));
 const backLabel=$derived(base==='/conversations'?'request history':base==='/money'?'financial records':base==='/knowledge'?'records':'work');
 const openRequests=$derived(requests.filter(i=>!['response_ready','completed','cancelled'].includes(i.status)));
 const incoming=$derived(items.filter(i=>i.kind==='document'));
 const nearBills=$derived(items.filter(i=>i.kind==='bill'&&i.dueAt&&Date.parse(i.dueAt)>=clock-86400000&&Date.parse(i.dueAt)<=clock+7*86400000).sort((a,b)=>Date.parse(a.dueAt!)-Date.parse(b.dueAt!)));
 const attentionRequests=$derived(requests.filter(i=>['failed','blocked'].includes(i.status)||['unknown','unconfirmed','failed'].includes(replyFor(i as OfficeRow)?.state??'')));
 const officeRequests=$derived([...attentionRequests,...openRequests.filter(i=>!attentionRequests.some(a=>a.id===i.id)).slice(0,3),...requests.filter(i=>i.status==='response_ready').slice(0,2)]);
 const appointments=$derived((data?.upcoming??[]).filter(a=>Date.parse(a.at)>clock&&!tech.test(a.title)).slice(0,4));
 const title=$derived(page==='today'?'Office':page==='money'?'Bills & payments':page==='requests'||page==='conversations'?'Request history':page==='search'?'Search records':workPage?'Work':page==='activity'?'Recorded activity':'Records');
 const viewNote=$derived.by(()=>{if(localView==='clients'&&clientBound)return [truth.clientProfiles,...registerSources.map(s=>s.message)].join(' ');if(resolved.unbound)return truth[localView]??'This view needs an authorized source that is not connected yet.';if(page==='conversations')return 'Earlier saved references. Unreviewed operator records are not business commitments; their original conversations remain protected.';if(page==='search')return 'Search file names, dates and saved record details. This search does not read file contents or private messages.';if(page==='money')return localView==='reconcile'?'These bill dates have passed. Check the bill and payment before assuming money is still due.':'These are saved bills and payment notes. They do not show a checked bank balance.';if(page==='activity'||localView==='history')return 'These are saved events. They do not prove that the work is finished.';if(localView==='requests')return 'These are your saved requests and replies. A reply does not mean the work is finished.';if(localView==='closed')return 'A reply or closing note is saved here. This does not change the original record or prove the work is finished.';if(localView==='incoming')return 'These files need to be matched to the right client and work.';if(localView==='clients')return clientBound?truth.clientProfiles:truth.clients;if(localView==='documents')return 'These are links to original files. Open each file in its secure service.';return 'Work that needs a next step. Important matters and earlier due dates appear first.';});
 const date=(v:string|null,time=false)=>!v||!Number.isFinite(Date.parse(v))?'Date not recorded':new Intl.DateTimeFormat(portalProfile.locale,{timeZone:portalProfile.timeZone,month:'short',day:'numeric',year:new Date(v).getFullYear()!==new Date().getFullYear()?'numeric':undefined,...(time?{hour:'numeric',minute:'2-digit'}:{})}).format(new Date(v));
 const original=(i:Row)=>i.manual?items.find(r=>r.kind==='request'&&r.sourceKey===i.id):i.kind==='request'?i:items.find(r=>r.kind==='request'&&(r.sourceKey==='office-check/'+i.id||r.sourceKey==='office-handle/'+i.id));
 const keyFor=replyKeyOf;
 const replyLabels:Record<string,string>={queued:'Request queued',working:'Request in progress',reply:'Response ready',failed:'Response needs attention',unknown:'Result not yet confirmed',unconfirmed:'Delivery not confirmed'};
 const status=(i:Row)=>isUnreviewedOperatorRecord(i)?'Operator record · purpose needs review':replyFor(i)?replyLabels[replyFor(i)!.state]:i.manual?i.recordedStatus:i.kind==='request'?(i.status==='response_ready'?'Response ready':i.status==='failed'?'Response failed or outcome unconfirmed':'Request saved'):i.kind==='source_document'?'Original file · match needs checking':i.kind==='client'?'Client details · work progress needs checking':i.kind==='document'?'Client match needs review':i.kind==='payment'?'Payment reported · needs checking':'Payment needs checking';
 const checkLabel=(i:Row)=>original(i)?.requestReference||businessReference('office-check/'+i.id)||businessReference('office-handle/'+i.id)?'View existing check':i.manual?'Check request progress':i.kind==='bill'?'Check payment status':i.kind==='payment'?'Check payment':i.kind==='source_document'?'Check document match':'Check client match';
 const rowId=(i:{id:string})=>'record-'+i.id.replace(/[^a-zA-Z0-9_-]/g,'-');
 const backHref=$derived(selected?`${base}${VIEWS[base.slice(1)]?`?view=${viewOf(selected)}`:''}#${rowId(selected)}`:base);
 const rowLink=(i:Row)=>isUnreviewedOperatorRecord(i)?'/conversations?item='+encodeURIComponent(i.id):detailHref(homeFor(i),i.id,VIEWS[homeFor(i).slice(1)]?viewOf(i):undefined);
 function clearFilters(){kindFilter='';stateFilter='';dueFilter='';}
 function clearPrivate(){const old=requestSession;requestSession=null;old?.dispose();data=null;actions=[];replies={};sending=[];query='';contextError='';lastOpened='';}
 function failed(e:unknown){error=e instanceof Error?e.message:'The original request could not be checked.';if(/sign in/i.test(error))clearPrivate();}
 async function load(){
  if(busy||!mounted)return;busy=true;let session=requestSession;
  try{
   if(!session){let created:BusinessRequestSession|undefined;created=await createBusinessRequestSession({signal:lifetime.signal,onRevoke:()=>{if(created&&requestSession===created){clearPrivate();error='The signed-in office changed or could not be verified. Reopen this view; no original request was resent.';}}});if(!mounted||lifetime.signal.aborted){created.dispose();return;}requestSession=created;session=created;}
   const next=await session.readBusinessView();if(!currentSession(session))return;
   if(typeof next.revision!=='string'||!Array.isArray(next.work)||!Array.isArray(next.documents))throw Error('Your business records could not be opened.');data=next;error='';
   if(page==='today'||workPage||page==='activity'||page==='search'||page==='knowledge'){
    try{const c=await session.readContext();if(!currentSession(session))return;actions=c.actionCoverage==='unclassified'?[]:Array.isArray(c.actions)?c.actions:[];contextError=c.actionCoverage==='unavailable'&&localView==='requests'?'Saved chat requests are not connected to this office.':c.actionCoverage==='unclassified'?'Earlier saved requests need a confirmed business link before they can be shown here.':'';}
    catch(e){if(!currentSession(session))return;if(!data)throw e;contextError='Saved office requests could not be checked. Any shown are the last available records.';}
   }
  }catch(e){if(!mounted||session&&!currentSession(session))return;failed(e);if(data)data={...data,current:false,office:data.office?{...data.office,sources:data.office.sources.map(s=>({...s,state:'stale'}))}:undefined};}
  finally{if(mounted){loading=false;busy=false;}}
 }
 async function openResult(i:Row){const session=requestSession;if(!session||!currentSession(session)||i.kind==='source_document'||isUnreviewedOperatorRecord(i))return;const r=original(i),ref=r?.requestReference??businessReference('office-check/'+i.id)??businessReference('office-handle/'+i.id)??businessReference(i.id);if(!ref)return;try{const reply=await session.readBusinessReply(ref,keyFor(i));if(currentSession(session))replies={...replies,[keyFor(i)]:reply};}catch(e){if(currentSession(session))failed(e);}}
 async function check(i:Row){
  const session=requestSession,key=keyFor(i);if(!session||!currentSession(session)||sending.includes(key))return;
  if(original(i)?.requestReference||businessReference('office-check/'+i.id)||businessReference('office-handle/'+i.id)||businessReference(i.id)){await openResult(i);return;}sending=[...sending,key];
  try{const checkPurpose=i.kind==='source_document'?'Check the existing client, service and period match for this source document reference. Do not process contents until the match is verified.':i.manual?'Check the original saved office request and any actual outcome evidence. Do not infer service completion from its manual status.':i.kind==='bill'?'Verify the invoice, due date and any confirmed matching payment or scheduled debit. Do not pay it.':i.kind==='payment'?'Verify this report against the original payment confirmation. Distinguish sent, received and bank settlement. Do not create or resend a payment.':(i.kind==='client'?'Read the current service or period records for this client in the authorized client source. Report what exists, what is missing and the next responsible person. Do not contact the client, change records, or treat this profile as a completed service.':'Check the authenticated client and service/period match and recorded processing hold. Do not process documents until scope is verified.');const reply=await session.requestBusinessCheck(key,{business:i.business,subject:i.title,originalMessage:i.href,recordId:i.id,checkPurpose});if(!currentSession(session))return;replies={...replies,[key]:reply};await load();}
  catch(e){if(currentSession(session))failed(e);}finally{if(currentSession(session))sending=sending.filter(k=>k!==key);}
 }
 $effect(()=>{if(mounted&&selected&&lastOpened!==selected.id){lastOpened=selected.id;void openResult(selected);}});
 // A contextual detail route moves focus into the opened record, so keyboard and
 // screen-reader users land on the result without losing the list behind it.
 $effect(()=>{if(mounted&&ref&&selected&&detail&&lastFocused!==selected.id){lastFocused=selected.id;detail.focus({preventScroll:true});}});
 onMount(()=>{lifetime=new AbortController();mounted=true;if(page==='search')searchInput?.focus();let stopped=false,polling=false;void load();const timer=setInterval(async()=>{clock=Date.now();if(stopped||document.hidden||polling)return;polling=true;try{if(selected){const r=replyFor(selected);if(r&&['queued','working'].includes(r.state))await openResult(selected);}}finally{polling=false;}},5000);const update=()=>{if(!stopped&&!document.hidden)void load();};window.addEventListener('portal:live-update',update);return()=>{mounted=false;stopped=true;lifetime.abort();clearPrivate();clearInterval(timer);window.removeEventListener('portal:live-update',update);};});
</script>

<svelte:head><title>{title} · {portalProfile.portalName||portalProfile.assistantName}</title></svelte:head>
<div class="office-workspace">
 <header><h1>{title}</h1><div class="utilities">{#if workPage&&!['requests','conversations'].includes(page)&&!recordRef}<div id="new-request" tabindex="-1"> {#if features.office.chat===false}
   {#if features.assistantLink}<a class="chat-request" href="/talk">Ask {portalProfile.assistantName} →</a>{/if}
  {:else if features.checked&&data&&requestSession}{#key requestSession.scopeKey}<OfficeRequestComposer session={requestSession} onSaved={load} onFailure={failed} requestIds={items.flatMap(i=>i.requestReference?[i.requestReference.requestId]:[])} />{/key}{/if}</div>{/if}{#if page==='today'}<a href="/work?view=requests#new-request">New request</a>{/if}<button class="quiet refresh-control" onclick={load} disabled={busy} aria-label={busy?'Checking records':'Refresh records'} title="Refresh records"><RefreshCw size={18} aria-hidden="true"/><span>{busy?'Checking…':'Refresh records'}</span></button></div></header>
 {#if page==='today'&&data&&!sources.length}<WorkspaceWelcome />{/if}
 {#if loading}<p role="status">Opening your work…</p>{/if}
 {#if error}<div class="notice" role="alert"><p>{error}</p>{#if !data}<a class="reopen-office" href={browser?$route.url.pathname+$route.url.search:"/work"} data-sveltekit-reload>Reopen this view</a>{/if}</div>{/if}
 {#if contextError&&!(data&&sources.length)}<p class="notice" role="alert">{contextError}</p>{/if}
 {#if data&&sources.length&&data.available!==false}<div class="coverage" class:needs-check={affectedSources.length>0||olderSources.length>0||!!contextError}><details><summary>{affectedSources.length||olderSources.length||contextError?'Some sources need a fresh check':'Source dates & coverage'}</summary>{#if affectedSources.length||olderSources.length||contextError}<p>Some office information is incomplete or needs a fresh check. A missing item does not mean nothing needs you.</p>{/if}{#if contextError}<p>{contextError}</p>{/if}{#each sources as s(s.id)}<p><strong>{s.label}</strong> · {date(s.checkedAt,true)}<br/>{s.message}</p>{/each}</details></div>{/if}
 {#if !recordRef}

  {#if page==='today'}
   <div class="office-intro"><p>Saved work and next steps.</p><span>{clientBound?'Client records are shown as saved. Open a record to check the work.':'Client work progress is not connected to this page yet.'}</span></div>
   {#if nearBills.length}<section><div class="section-heading"><h2 class="icon-heading"><ExecutiveIcon name="money" size={22}/> Bills to check</h2><a href="/money">All bills →</a></div><p class="qualification">Dates and amounts come from saved bills. Check the payment before treating a bill as paid.</p><ul class="matter-list">{#each nearBills.slice(0,6) as i(i.id)}<li><a class="matter-title" href={detailHref('/money',i.id,'bills')}>{i.title}</a><span class="amount">{i.amount}</span><span>Recorded due date {i.due}</span><span class="state">Payment needs checking</span><a class="next-action" href={detailHref('/money',i.id,'bills')}>Review payment status →</a></li>{/each}</ul></section>{/if}   {#if incoming.length}<section><div class="section-heading"><h2 class="icon-heading"><ExecutiveIcon name="briefings" size={22}/> Files to match</h2><a href="/work?view=incoming">Review all {incoming.length} →</a></div><ul class="matter-list">{#each incoming.slice(0,3) as i(i.id)}<li><a class="matter-title" href={detailHref('/work',i.id,'incoming')}>{i.title}</a><span>Client and work match needs checking</span><a class="next-action" href={detailHref('/work',i.id,'incoming')}>Review match →</a></li>{/each}</ul></section>{/if}
   {#if requests.length}<section><div class="section-heading"><h2 class="icon-heading"><ExecutiveIcon name="work" size={22}/> Your requests</h2><a href="/work?view=requests">All requests →</a></div><ul class="matter-list">{#each officeRequests as i(i.id)}<li><a class="matter-title" href={detailHref('/work',i.id,'requests')}>{i.title}</a><span class="state">{status(i)}</span><a class="next-action" href={detailHref('/work',i.id,'requests')}>View original request →</a></li>{/each}</ul></section>{/if}
   {#if appointments.length}<section><div class="section-heading"><h2 class="icon-heading"><ExecutiveIcon name="today" size={22}/> Coming up</h2><a href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Open calendar ↗</a></div><ul class="matter-list">{#each appointments as a}<li><strong class="matter-title">{a.title}</strong><span>{date(a.at,true)}</span><span>{a.qualification}{a.sourceCurrent?'':' Current schedule not rechecked.'}</span>{#if a.href}<a class="next-action" href={a.href} target="_blank" rel="noopener noreferrer">Open appointment ↗</a>{/if}</li>{/each}</ul></section>{/if}
   {#if !loading&&data&&!nearBills.length&&!incoming.length&&!requests.length&&!appointments.length}<p class="empty">No current work is listed in this view. Other business records may still need checking. <a href="/talk">Ask {portalProfile.assistantName} →</a></p>{/if}
  {:else}
   {#if allowedViews.length}<nav class="local-nav" bind:this={localNavigation} aria-label={page==='money'?'Financial record views':page==='knowledge'?'Record views':'Work views'}>{#each [...allowedViews,...unboundViews] as v}<a class:active={localView===v} href={`/${viewKey}?view=${v}`} aria-current={localView===v?'page':undefined}>{VIEW_LABELS[v]??v}</a>{/each}</nav>{/if}
   {#if resolved.unknown}<p class="notice" role="status">That view is not part of this office. Showing {VIEW_LABELS[localView]??localView}. Nothing was removed, re-sent or changed.</p>{/if}
   <p class="qualification" id="record-note">{viewNote}</p>
   {#if resolved.unbound}<p class="notice" role="status">{truth[localView]??'This view needs an authorized source that is not connected yet.'} <a href="/talk">Ask {portalProfile.assistantName} about it →</a></p>{/if}
   {#if !resolved.unbound&&data?.available===false&&!rows.length&&!error}
    <p class="empty">This office has no connected {page==='money'?'billing':page==='knowledge'?'document':page==='work'?'work':'business records'} source yet. <a href="/settings?section=connections#office-sources">View office connections →</a></p>
   {:else if !resolved.unbound}
    <div class="record-toolbar"><label class="search"><span class="sr-only">{page==='search'?'Search connected records':'Search these records'}</span><Search size={18} aria-hidden="true"/><input type="search" bind:this={searchInput} bind:value={query} maxlength="240" autocomplete="off" spellcheck="false" placeholder="Search these records" /></label>
    {#if showFilters}<button class="filter-toggle quiet" data-filtered={facetFilterCount>0} aria-label={facetFilterCount?`Filters, ${facetFilterCount} applied`:'Filters'} aria-expanded={filtersOpen} aria-controls="record-filters" onclick={()=>filtersOpen=!filtersOpen}><SlidersHorizontal size={18} aria-hidden="true"/><span>Filters</span>{#if facetFilterCount}<span class="filter-dot" aria-hidden="true"></span>{/if}</button>{/if}</div>{#if showFilters}<div id="record-filters" class="filters" class:filters-open={filtersOpen} aria-label="Record filters">
     {#if visibleFacets.kinds.length}<fieldset><legend>Kind</legend><div class="chips">{#each visibleFacets.kinds as f}<label><input type="radio" name="kind" value={f.value} bind:group={kindFilter} /><span>{f.label} ({f.count})</span></label>{/each}<label><input type="radio" name="kind" value="" bind:group={kindFilter} /><span>All</span></label></div></fieldset>{/if}
     {#if visibleFacets.states.length}<fieldset><legend>Status here</legend><div class="chips">{#each visibleFacets.states as f}<label><input type="radio" name="state" value={f.value} bind:group={stateFilter} /><span>{f.label} ({f.count})</span></label>{/each}<label><input type="radio" name="state" value="" bind:group={stateFilter} /><span>All</span></label></div></fieldset>{/if}
     {#if hasDateFilter}<fieldset><legend>Recorded date</legend><div class="chips"><label><input type="radio" name="due" value="" bind:group={dueFilter} /><span>Any</span></label><label><input type="radio" name="due" value="past" bind:group={dueFilter} /><span>Date passed</span></label><label><input type="radio" name="due" value="week" bind:group={dueFilter} /><span>Next 7 days</span></label></div></fieldset>{/if}
     {#if facetFilterCount}<button class="quiet" onclick={clearFilters}>Clear filters</button>{/if}
    </div>{/if}
    {#if page==='search'&&anyFilter}<p class="qualification" role="status">{visible.length} matching {visible.length===1?'record':'records'} in the connected sources. Other sources may not be connected.</p>{/if}
    {#if page==='search'&&!anyFilter}<p class="qualification">Enter a subject, document title, amount or recorded context to search connected records.</p>{:else}
     <ul class="matter-list record-list">{#each visible as i(i.id)}<li id={rowId(i)} tabindex="-1"><a class="record-link" href={rowLink(i)}><span class="record-identity"><span class="matter-title">{i.title}</span>{#if i.amount}<span class="amount">{i.amount}</span>{/if}</span><span class="record-meta"><span>{i.business}</span><span>Recorded {date(i.observedAt)}</span></span><span class="record-action-line"><span class="state">{status(i)}{i.due?` · ${recordedTimingLabel(i)} ${i.due}`:''}</span><span class="record-open">{i.kind==='request'?'Open request':'Review'} <span aria-hidden="true">→</span></span></span>{#if i.kind==='document'||i.kind==='source_document'}<span class="record-next">Next: check the original client and service match</span>{/if}</a></li>{/each}</ul>
     {#if localView==='clients'&&clientTotal>visible.length}<p class="qualification" role="status">Showing the first {visible.length} of {clientTotal} recorded rows, soonest recorded due date first. The full register stays in its own sheet.</p>{/if}
   {#if !loading&&data&&!visible.length&&data.available!==false}<p class="empty">{anyFilter?'No matching records in this connected view. Other sources may not be connected.':'No records in this connected category. Other sources may still need checking.'}</p>{/if}
    {/if}
   {/if}
  {/if}
 {/if}
 {#if selected}
  <section id="record-details" bind:this={detail} tabindex="-1" class="item-workspace" aria-labelledby="item-title"><div class="section-heading"><h2 id="item-title">{selected.title}</h2><a href={backHref}>← Back to {backLabel}</a></div>
   <p class="record-context">{selected.business} · {selected.kind==='request'?(isUnreviewedOperatorRecord(selected)?'Earlier operator reference':'Original request'):recordKindLabel(selected.kind)}</p>
   <p class="state">{status(selected)}</p>
   {#if selected.due}<p>{recordedTimingLabel(selected)} <strong>{selected.due}</strong>{selected.amount&&!['not stated','not recorded','unknown'].includes(selected.amount.trim().toLowerCase())?` · ${selected.amount}`:''}</p>{/if}
   <p>{selected.summary}</p>
   <p><strong>Next step</strong> · {isUnreviewedOperatorRecord(selected)?'The assigned operating partner must review this earlier record and confirm its intended audience. Original conversation access is unchanged; nothing will be resent.':selected.kind==='request'&&!selected.manual?'Read the original progress and verify its business result. A saved request does not prove that work has started or finished.':selected.next}</p>
   <div class="item-actions">
    {#if selected.href&&selected.kind!=='source_document'}<SourceLink href={selected.href} label="Open original email"/>{/if}
    {#if selected.kind==='source_document'}<SourceLink href={selected.href!} label="Open the original"/>{/if}
    {#if selected.recordHref&&selected.kind!=='request'&&selected.kind!=='source_document'}<SourceLink href={selected.recordHref} label="Open source record"/>{/if}
    {#if isUnreviewedOperatorRecord(selected)}<p class="qualification">Earlier reference retained for review. This office does not open or resubmit the original operator conversation.</p>{:else if selected.kind==='request'&&!selected.manual}<button onclick={()=>openResult(selected!)}>Read original progress</button>{:else}<button onclick={()=>check(selected!)} disabled={sending.includes(keyFor(selected))}>{sending.includes(keyFor(selected))?'Saving check…':checkLabel(selected)}</button>{/if}
   </div>
   {#if replyFor(selected)}{@const reply=replyFor(selected)!}{#if reply.request}<div class="original-request"><h3>Your request</h3><p>{tech.test(reply.request)?'Review the original request with your assistant. No business outcome is confirmed here.':reply.request}</p></div>{/if}<div class="response" role="status"><h3>{replyLabels[reply.state]}</h3>{#if reply.state==='reply'}<p class="qualification">This is a saved reply. Check the work itself before marking it done.</p>{/if}<p>{tech.test(reply.text)?'The original response needs review with your assistant. No business outcome is confirmed here.':reply.text}</p><a href="/talk">Continue with {portalProfile.assistantName} →</a></div>{/if}
   <details class="item-evidence"><summary>Dates and checks</summary><p>Recorded {date(selected.observedAt,true)}{selected.checkedAt?` · Last source read ${date(selected.checkedAt,true)}`:''}</p><p>{selected.manual?'This office status is manually recorded, not a confirmed service result.':selected.recordedStatus||'This record does not prove that the work is finished.'}</p><p>A saved record, reply or alert does not mean a payment cleared, a filing was accepted, or the work is finished.</p></details>
  </section>
 {:else if heldReference&&!loading}<p class="notice" role="status">This earlier operator reference is retained in request history, not presented as current business work. Its original conversation remains protected; nothing was resent. <a href={'/conversations?item='+encodeURIComponent(heldReference.id)}>View retained reference →</a></p>{:else if recordRef&&!loading&&data}<p class="notice" role="status">This record is not in the available connected view. No replacement request has been submitted. <a href={base}>Return to {page==='money'?'financial records':workPage?'work':'records'} →</a></p>{/if}
</div>
<style>
 .filter-toggle[data-filtered=true]{border-color:var(--accent)}.filter-dot{width:6px;height:6px;border-radius:50%;background:var(--accent);flex:none}

 .icon-heading{display:flex;align-items:center;gap:.45rem}

 .office-workspace{max-width:76rem;margin-inline:auto;color:var(--text)}header,.section-heading{display:flex;justify-content:space-between;align-items:center;gap:.75rem;flex-wrap:wrap}header{margin-bottom:.7rem}h1{font-size:clamp(1.25rem,1.15rem + .35vw,1.5rem);margin:0}h2{font-size:1rem;margin:0;min-width:0;overflow-wrap:anywhere}.section-heading h2{flex:1}h3{font-size:.95rem;margin:.25rem 0}.utilities,.item-actions{display:flex;gap:.7rem;align-items:center;flex-wrap:wrap}a{color:var(--accent);font-weight:650;text-decoration:none}a:hover{text-decoration:underline}button,input,legend{font:inherit}button{min-height:44px;padding:.5rem .75rem;background:var(--accent);color:var(--on-accent);border:1px solid var(--border);border-radius:.4rem;cursor:pointer}button:disabled{opacity:.65;cursor:wait}.quiet{background:var(--surface);color:var(--text);font-size:.95rem}.coverage{display:flex;gap:.6rem;align-items:baseline;flex-wrap:wrap;margin:.4rem 0;font-size:.78rem;color:var(--muted)}.coverage details>p{margin:.5rem 0}.coverage summary{cursor:pointer;min-height:32px}.office-intro{display:flex;gap:.25rem 1rem;flex-wrap:wrap;margin:.5rem 0 1rem;color:var(--muted);font-size:.83rem}.office-intro p{margin:0}.office-intro span{font-size:.9rem}section{margin:1rem 0 1.3rem}.section-heading>a{font-size:.82rem;min-height:36px;display:inline-flex;align-items:center}.qualification{font-size:.9rem;color:var(--muted);margin:.4rem 0 .7rem;line-height:1.5}.matter-list{list-style:none;padding:0;margin:0;border-top:1px solid var(--border)}.matter-list li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.2rem 1rem;padding:1rem .2rem;border-bottom:1px solid var(--border);font-size:1rem;align-items:center}.matter-title{font-size:1.05rem;line-height:1.45;overflow-wrap:anywhere}.matter-list li>span:not(.amount){grid-column:1;font-size:.88rem;color:var(--muted)}.amount{font-variant-numeric:tabular-nums;font-weight:650;grid-column:2;grid-row:1}.matter-list .next-action{grid-column:2;grid-row:2 / span 2;font-size:.8rem;min-height:40px;display:flex;align-items:center}.matter-list .state{color:var(--text);font-size:.9rem}.local-nav{display:flex;gap:.4rem;border-bottom:1px solid var(--border);margin:.7rem 0;overflow-x:auto}.local-nav a{min-height:44px;display:flex;align-items:center;padding:.5rem .8rem;color:var(--muted);white-space:nowrap}.local-nav a.active{color:var(--accent);box-shadow:inset 0 -2px var(--accent)}.search{font-size:.88rem;color:var(--muted);display:grid;gap:.25rem;margin:.8rem 0;max-width:32rem}.search input{min-height:44px;border:1px solid var(--border);border-radius:.4rem;padding:.5rem .7rem;background:var(--surface);color:var(--text);width:100%;min-width:0}.filters{display:flex;gap:.75rem 1.5rem;flex-wrap:wrap;align-items:flex-start;margin:.6rem 0}.filters fieldset{border:0;padding:0;margin:0;min-width:0}.filters legend{font-size:.75rem;color:var(--muted);padding:0;margin-bottom:.3rem}.chips{display:flex;gap:.4rem;flex-wrap:wrap}.chips label{display:inline-flex;align-items:center;gap:.35rem;min-height:44px;padding:.4rem .65rem;border:1px solid var(--border);border-radius:2rem;font-size:.78rem;color:var(--text);background:var(--surface);cursor:pointer}.chips input{accent-color:var(--accent);margin:0;width:auto}.chips span{color:var(--muted);font-variant-numeric:tabular-nums}.chips label:has(input:checked){border-color:var(--accent);color:var(--accent);background:var(--accent-bg)}.notice,.empty{padding:.7rem .8rem;background:var(--surface-alt);border-left:3px solid var(--accent);font-size:1rem;line-height:1.65}.item-workspace{padding:clamp(.8rem,.6rem + 1vw,1.25rem);border:1px solid var(--border);border-radius:.5rem;background:var(--surface);scroll-margin-top:1rem}.item-workspace p{font-size:1rem;line-height:1.65;overflow-wrap:anywhere}.item-workspace .state{font-weight:650}.item-actions{margin:.7rem 0}.item-actions :global(a){display:inline-flex;align-items:center;min-height:44px;font-size:.82rem}.response{margin:1rem 0;padding:.7rem .8rem;background:var(--surface-alt);border-radius:.4rem}.response p,.original-request p{white-space:pre-wrap}.item-evidence{margin-top:.8rem;font-size:.9rem;color:var(--muted)}summary{cursor:pointer;min-height:36px;align-content:center}.office-workspace :is(a,button,summary,input,label):focus-visible{outline:2px solid var(--focus);outline-offset:3px}@media(max-width:600px){.matter-list li{grid-template-columns:minmax(0,1fr);gap:.3rem}.amount{grid-column:1;grid-row:auto}.matter-list .next-action{grid-column:1;grid-row:auto;min-height:44px}.matter-list li>span:not(.amount){grid-column:1}.utilities{gap:.5rem}.utilities a{min-height:44px;display:flex;align-items:center}.search input{font-size:16px}.item-actions{align-items:stretch;flex-direction:column}.item-actions button{width:100%}.coverage{display:block}.filters{display:block}.filters fieldset{margin-bottom:.7rem}}

 /* One destination per record: the whole row opens its detail, rather than
    repeating a title link and a second full-width review link on phones. */
 .record-list li{display:block;padding:0}
 .record-link{display:grid;gap:.25rem;min-height:44px;padding:.8rem .25rem;color:var(--text);font-weight:400;border-radius:.25rem}
 .record-link:hover{text-decoration:none;background:var(--surface-alt)}
 .record-link:hover .matter-title{text-decoration:underline}
 .record-identity{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.5rem}
 .record-identity .matter-title{min-width:0;flex:1 1 12ch;color:var(--accent);font-weight:650}
 .record-identity .amount{flex:0 1 auto;max-width:100%;text-align:start;line-height:1.35}
 .record-meta{display:flex;flex-wrap:wrap;gap:0 .65rem;color:var(--muted);font-size:.8rem;line-height:1.4}
 .record-action-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem}
 .record-action-line .state{flex:1 1 20ch;min-width:0;font-size:.85rem;line-height:1.4}
 .record-action-line .record-open{flex:none;white-space:nowrap}
 .record-open{flex:none;white-space:nowrap;color:var(--accent);font-size:.78rem;font-weight:650}
 .record-next{font-size:.83rem;line-height:1.4;color:var(--muted)}
 :global(:root[data-density='compact']) .record-link{padding:.5rem .2rem;gap:.2rem}
 @media(max-width:600px){.record-identity .matter-title{font-size:1rem}.record-meta{font-size:.75rem}.record-action-line .state{font-size:.8rem}}
 /* Section navigation is one natural-width, horizontally scrollable strip.
    Links keep real navigation semantics and keyboard focus scrolls them into view. */
 .local-nav{display:flex;flex-wrap:nowrap;align-items:stretch;gap:1.25rem;overflow-x:auto;overflow-y:hidden;overscroll-behavior-inline:contain;scrollbar-width:thin;scrollbar-color:var(--border) transparent;padding:0 .15rem .2rem;border-bottom:1px solid var(--border);border-radius:0;background:transparent}
 .local-nav a{flex:0 0 auto;min-width:44px;min-height:48px;padding:.65rem .1rem;white-space:nowrap;overflow-wrap:normal;text-align:start;justify-content:center;line-height:1.4;font-size:.875rem;font-weight:500;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--muted)}
 .local-nav a.active{color:var(--accent);background:transparent;box-shadow:inset 0 -3px var(--accent);font-weight:700}
 .local-nav a:focus-visible{outline-offset:-3px}

 .chat-request{display:inline-flex;align-items:center;min-height:44px;color:var(--accent);font-size:.875rem;font-weight:650}.notice p{margin:0}.reopen-office{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:.65rem;padding:.45rem .8rem;border:1px solid var(--accent);border-radius:.6rem;background:var(--accent);color:var(--on-accent);font-weight:650;text-decoration:none}


 /* Mobile work lists: separate each card and keep content away from its edges. */
 @media(max-width:1023px){
  :global(:root) .office-workspace .matter-list:not(.record-list){display:grid;gap:.6rem;border-top:0;margin:.5rem 0 0}
  :global(:root) .office-workspace .matter-list:not(.record-list)>li{padding:.7rem .8rem;gap:.2rem .5rem;border:1px solid var(--border);border-radius:.75rem;background:var(--surface);min-width:0}
  :global(:root) .office-workspace .matter-list:not(.record-list) .matter-title{font-size:.92rem;line-height:1.4;font-weight:650}
  :global(:root) .office-workspace .matter-list:not(.record-list)>li>span:not(.amount){font-size:.78rem;line-height:1.45}
  :global(:root) .office-workspace .matter-list:not(.record-list) .amount{font-size:.9rem;line-height:1.4}
  :global(:root) .office-workspace .matter-list:not(.record-list) .next-action{min-height:44px;font-size:.76rem;line-height:1.4;margin-top:.15rem;justify-self:start}
  :global(:root) .office-workspace .office-intro{margin:.25rem 0 .65rem;gap:.2rem;line-height:1.45;font-size:.8rem}
  :global(:root) .office-workspace .office-intro span{font-size:.8rem;line-height:1.45}
  :global(:root) .office-workspace>section{margin:.85rem 0 1.15rem}
  :global(:root) .office-workspace .section-heading{gap:.45rem .65rem;align-items:center}
  :global(:root) .office-workspace .section-heading>a{min-height:44px;flex:none}
  :global(:root) .office-workspace .qualification{font-size:.8rem;line-height:1.5;margin:.35rem 0 .6rem}
 }


 :global(:root) .office-workspace .matter-list .next-action{min-height:44px}
</style>
