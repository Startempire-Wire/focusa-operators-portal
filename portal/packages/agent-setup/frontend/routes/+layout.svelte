<script lang="ts">
 import{browser,version as buildVersion}from'$app/environment';
 import{startPwaUpdates}from'../../../shared/pwa-updates/bootstrap.mjs';import{pwaBinding}from'$lib/portal/pwa-binding';import{onMount,setContext,type Snippet}from'svelte';import{Monitor,Menu,X,ChevronRight,ShieldCheck}from'@lucide/svelte';import{Dialog}from'bits-ui';import{page}from'$app/stores';
 import {publishFeatures,features} from '$lib/portal/features.svelte';
 import BotWorkspaceNav from'$lib/business/BotWorkspaceNav.svelte';import{BOT_WORKSPACE_NAV,type BotWorkspaceNavPort,type WorkerNavBot}from'$lib/business/bot-workspace-nav';
 import ExecutiveIcon from'$lib/shell/ExecutiveIcon.svelte';import PortalTitleBar from'$lib/shell/PortalTitleBar.svelte';import{configuredNavigation,navigationSection}from'$lib/shell/navigation';
 import{portalProfile,refreshBusinessSettings}from'$lib/portal/installation';import{startOfficeLive}from'$lib/portal/live.svelte';import{startPortalAgentTools,portalTechnicalScope}from'$lib/portal/agent-tools';
 import GlobalUtilities from'$lib/utilities/GlobalUtilities.svelte';import{GLOBAL_UTILITIES,type GlobalUtilityActions,type UtilityLoader}from'$lib/utilities/context';
 import SoftwareAbout from'$lib/portal/SoftwareAbout.svelte';import LiveUpdateNote from'$lib/portal/LiveUpdateNote.svelte';
 import NotificationHost from'$lib/notifications/NotificationHost.svelte';import{createNotificationDisplay,NOTIFICATION_DISPLAY}from'$lib/notifications/display.svelte';
 import'$lib/shell/library.css';import'$lib/shell/appearance.css';import'$lib/shell/emoji.css';import'$lib/shell/mobile-experience.css';import AppearanceControls from'$lib/shell/AppearanceControls.svelte';
 const notificationDisplay=createNotificationDisplay();setContext(NOTIFICATION_DISPLAY,notificationDisplay);
 let workerNav=$state<WorkerNavBot[]>([]),workerNavCanAdd=$state(false),workerNavScope:string|null=null;
 setContext<BotWorkspaceNavPort>(BOT_WORKSPACE_NAV,{publish:value=>{if(!value||!(/^[a-f0-9]{64}$/.test(value.scope))||!Array.isArray(value.bots))return;if(workerNavScope!==value.scope)workerNav=[];workerNavScope=value.scope;workerNav=value.bots.slice(0,100).map(bot=>({...bot}));workerNavCanAdd=value.canAdd===true;},clear:scope=>{if(scope&&scope!==workerNavScope)return;workerNav=[];workerNavCanAdd=false;workerNavScope=null;}});
 const selectedBotId=$derived(browser&&$page.url.pathname==='/today'&&$page.url.searchParams.get('section')==='workforce'?$page.url.searchParams.get('bot')??undefined:undefined);
 const loadSearch:UtilityLoader=async()=>({component:(await import('$lib/executive/BusinessWorkspace.svelte')).default,props:{page:'search'}});
 const loadChat:UtilityLoader=async()=>{
  const [shell,chat]=await Promise.all([import('$lib/portal/OfficeChat.svelte'),import('$lib/voice/components/LiveChat.svelte')]);
  return {component:shell.default,props:{Chat:chat.default}};
 };
 let chatRequest=$state(0);setContext<GlobalUtilityActions>(GLOBAL_UTILITIES,{openChat:()=>{chatRequest+=1;}});
 let{children}:{children:Snippet}=$props();let technicalAllowed=$state(false),networkAllowed=$state(false),menuOpen=$state(false),menuButton=$state<HTMLButtonElement|null>(null);const menu=$derived(configuredNavigation(portalProfile.menu).map(item=>{
  const details:Record<string,string|undefined>={
   '/briefings':features.office.reports===false?'Report library not connected':undefined,
   '/talk':features.office.chat===false?(features.assistantLink?'Open your private chat':'Chat not connected'):undefined,
   '/work':features.office.records===false?'Work and requests · source not connected':undefined,
   '/money':features.office.records===false?'Bills and payments · source not connected':undefined,
   '/knowledge':features.office.records===false?'Source documents not connected':undefined,
   '/search':features.office.records===false?'Search needs a records source':undefined
  };
  return {...item,description:details[item.href]??item.description};
 }));const portalName=$derived(portalProfile.portalName||portalProfile.assistantName);
 const technicalWorkspace=$derived($page.url.pathname==='/team'||$page.url.pathname.startsWith('/team/'));
 const activeSection=$derived(navigationSection($page.url.pathname));
 const primaryMenu=$derived(menu.filter(item=>item.section==='primary').slice(0,4));
 const technicalScope=$derived(portalTechnicalScope($page.url.pathname,technicalAllowed));
 $effect(()=>{document.documentElement.lang=portalProfile.locale;});$effect(()=>{void $page.url.pathname;menuOpen=false;});
 $effect(()=>{if(!browser)return;const scope=technicalScope,controller=new AbortController();let stop:(()=>void)|undefined;void startPortalAgentTools({technicalScope:scope,signal:controller.signal}).then(result=>{if(controller.signal.aborted)result.dispose();else stop=result.dispose;});return()=>{controller.abort();stop?.();};});
 onMount(()=>{
  const chrome=document.querySelector<HTMLElement>('.portal-chrome'),dock=document.querySelector<HTMLElement>('.mobile-dock');
  const measureChrome=()=>{document.documentElement.style.setProperty('--portal-header-height',`${chrome?.getBoundingClientRect().height??64}px`);document.documentElement.style.setProperty('--mobile-dock-height',`${dock?.getBoundingClientRect().height??72}px`);};
  const geometry=new ResizeObserver(measureChrome);if(chrome)geometry.observe(chrome);if(dock)geometry.observe(dock);measureChrome();
  const updates=startPwaUpdates({appId:pwaBinding.appId,buildVersion});
  const permission=new AbortController();let readingPermission=false;
  const refreshPermission=async()=>{if(readingPermission||permission.signal.aborted)return;readingPermission=true;try{const response=await fetch('/api/core/health',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([permission.signal,AbortSignal.timeout(9000)])});const value=response.ok&&response.headers.get('content-type')?.includes('json')?await response.json():null;if(!permission.signal.aborted){
   publishFeatures(value);
   networkAllowed=value?.capabilities?.network?.canRead===true;
   technicalAllowed=networkAllowed||value?.capabilities?.team?.canRead===true;
  }}catch{if(!permission.signal.aborted){publishFeatures(null);networkAllowed=false;technicalAllowed=false;}}finally{readingPermission=false;}};
  const refresh=()=>{void refreshBusinessSettings().catch(()=>{});void refreshPermission();};
  const update=()=>void refreshPermission();refresh();window.addEventListener('portal:settings-published',refresh);window.addEventListener('portal:live-update',update);
  document.documentElement.dataset.appReady='true';window.dispatchEvent(new Event('operating-partner:ready'));const stopLive=startOfficeLive();
  return()=>{geometry.disconnect();updates?.dispose();permission.abort();window.removeEventListener('portal:settings-published',refresh);window.removeEventListener('portal:live-update',update);stopLive();};
 });
</script>
<svelte:head><title>{portalName}</title><meta name="description" content={portalProfile.tagline}/><meta name="robots" content="noindex,noarchive"/><meta name="application-name" content={portalName}/><meta name="apple-mobile-web-app-title" content={portalName}/><link rel="icon" href={portalProfile.logo}/><link rel="apple-touch-icon" href={portalProfile.logo}/></svelte:head>
<svelte:window onkeydown={event=>{if(event.key==='Escape'&&!event.defaultPrevented&&menuOpen){menuOpen=false;menuButton?.focus({preventScroll:true});}}}/>
<a class="skip-link" href="#main">Skip to content</a>
<header class="portal-chrome">
 <PortalTitleBar title={portalName} logo={portalProfile.logo} tagline={portalProfile.tagline} showMenu={false}/>
 <GlobalUtilities fullPage={$page.url.pathname==='/talk'} {loadSearch} {loadChat} showBrand={false} assistantName={portalProfile.assistantName} portalName={portalProfile.portalName} guide={portalProfile.guide} guideHref={portalProfile.guideHref} businessName={portalProfile.businessName} {chatRequest} mobileNavigation={!technicalWorkspace} navigationKey={$page.url.pathname+(browser?$page.url.search:'')}/>
</header>
{#if technicalWorkspace}
 <div class="technical-shell style-nova">
  <header class="technical-header"><a class="technical-brand" href="/team">Engineering workspace</a><a href="/today">Open business office →</a></header>
  <nav class="technical-nav" aria-label="Engineering workspace"><a href="/team" aria-current={$page.url.pathname==='/team'?'page':undefined}>Sessions</a><a href="/team/history" aria-current={$page.url.pathname==='/team/history'?'page':undefined}>Authorized history</a><a href="/team/reference" aria-current={$page.url.pathname==='/team/reference'?'page':undefined}>Repository references</a><a href="/team/computers" aria-current={$page.url.pathname==='/team/computers'?'page':undefined}>Computers &amp; connections</a></nav>
  <main id="main" tabindex="-1"><LiveUpdateNote/>{@render children()}<SoftwareAbout/></main>
 </div>
{:else}
 <div class="portable-shell app-shell style-nova">
  <aside class="sidebar" aria-label={portalName+' navigation'}>
   <nav id="office-navigation" aria-label="Your office">
    <div class="nav-group">{#each menu.filter(item=>item.section==='primary') as item(item.href)}<a href={item.href} class:active={activeSection===item.href} aria-current={activeSection===item.href?'page':undefined} title={item.description}><ExecutiveIcon name={item.icon} size={20}/><span>{item.label}</span></a>{/each}</div>
    <div class="nav-group secondary">{#each menu.filter(item=>item.section==='secondary') as item(item.href)}<a href={item.href} class:active={activeSection===item.href} aria-current={activeSection===item.href?'page':undefined} title={item.description}><ExecutiveIcon name={item.icon} size={20}/><span>{item.label}</span></a>{/each}{#if networkAllowed}<a href="/system" class:active={$page.url.pathname==='/system'} aria-current={$page.url.pathname==='/system'?'page':undefined}><Monitor size={20}/><span>Network &amp; system</span></a>{/if}</div>
    {#if menu.some(item=>item.href==='/today')}<BotWorkspaceNav bots={workerNav} selectedId={selectedBotId} canAdd={workerNavCanAdd}/>{/if}
   </nav>
   <details class="appearance"><summary>Appearance</summary><AppearanceControls/></details><p class="guardrail">Private · protected access</p>
  </aside>
  <Dialog.Root bind:open={menuOpen}>
   <Dialog.Portal><nav class="mobile-dock" aria-label="Primary mobile navigation">{#each primaryMenu as item(item.href)}<a href={item.href} class:active={activeSection===item.href} aria-current={activeSection===item.href?'page':undefined}><ExecutiveIcon name={item.icon} size={20}/><span>{item.mobileLabel??item.label}</span></a>{/each}<Dialog.Trigger bind:ref={menuButton} class={'dock-more'+(!primaryMenu.some(item=>item.href===activeSection)?' active':'')} aria-label="More sections"><Menu size={20} aria-hidden="true"/><span>More</span></Dialog.Trigger></nav></Dialog.Portal>
   <Dialog.Portal><Dialog.Overlay class="section-sheet-overlay"/><Dialog.Content class="section-sheet"><div class="sheet-heading"><div><Dialog.Title class="sheet-title">Your office</Dialog.Title><Dialog.Description class="sheet-description">Everything you need, in one place.</Dialog.Description></div><Dialog.Close class="sheet-close" aria-label="Close sections"><X size={22}/></Dialog.Close></div><nav class="sheet-links" aria-label="All office sections">{#each menu as item(item.href)}<a href={item.href} aria-current={activeSection===item.href?'page':undefined} onclick={()=>menuOpen=false}><span class="sheet-icon"><ExecutiveIcon name={item.icon} size={21}/></span><span><strong>{item.label}</strong><small>{item.description}</small></span><ChevronRight size={18} aria-hidden="true"/></a>{/each}{#if networkAllowed}<a href="/system" onclick={()=>menuOpen=false}><span class="sheet-icon"><Monitor size={21}/></span><span><strong>Network &amp; system</strong><small>Assigned computers, assistants and approved service links</small></span><ChevronRight size={18} aria-hidden="true"/></a>{/if}</nav><p class="sheet-privacy"><ShieldCheck size={16} aria-hidden="true"/>Private · protected access</p></Dialog.Content></Dialog.Portal>
  </Dialog.Root>
  <main id="main" tabindex="-1"><BotWorkspaceNav mode="mobile" bots={workerNav} selectedId={selectedBotId} canAdd={workerNavCanAdd}/><LiveUpdateNote/>{@render children()}<SoftwareAbout/></main>
 </div>
{/if}
<NotificationHost display={notificationDisplay}/>
<style>
  .technical-shell{min-height:calc(100dvh - var(--global-tools-height,57px));background:var(--bg);color:var(--text)}.technical-header{display:flex;justify-content:space-between;gap:1rem;align-items:center;flex-wrap:wrap;padding:.7rem var(--page-pad);border-bottom:1px solid var(--border);background:var(--surface)}.technical-header a{display:inline-flex;align-items:center;min-height:44px;color:var(--accent);text-decoration:none;font-size:.85rem}.technical-header .technical-brand{color:var(--text);font-size:1rem;font-weight:750}.technical-nav{display:flex;flex-wrap:wrap;gap:.3rem;padding:.3rem var(--page-pad);border-bottom:1px solid var(--border)}.technical-nav a{padding:.5rem .8rem;font-size:.85rem}.technical-nav a[aria-current='page']{background:var(--accent-bg);color:var(--accent)}.technical-shell main{max-width:90rem;padding-bottom:var(--page-pad)}
  .skip-link { position:fixed; top:.5rem; left:.5rem; transform:translateY(-200%); z-index:90; padding:.75rem; background:var(--surface); border:2px solid var(--focus); }
  .skip-link:focus { transform:none; }
  .app-shell { --notification-bottom-offset:5.5rem; min-height:calc(100dvh - var(--global-tools-height,57px)); display:grid; grid-template-columns:minmax(0,1fr); }
  .sidebar { min-width:0;display:none!important; padding:var(--space); padding-top:max(var(--space),env(safe-area-inset-top)); padding-left:max(var(--space),env(safe-area-inset-left)); display:flex; flex-direction:column; gap:var(--space); background:var(--surface); border-bottom:1px solid var(--border); }









  nav { display:none; gap:1rem; }

  .nav-group { display:grid; gap:.25rem; grid-template-columns:repeat(2,minmax(0,1fr)); }
  nav a { display:flex; align-items:center; gap:.68rem; min-height:44px; padding:.68rem .8rem; border:1px solid transparent; border-radius:.72rem; color:var(--muted); text-decoration:none; }
  nav a:hover,nav a.active { background:var(--accent-bg); border-color:color-mix(in srgb,var(--border) 75%,transparent); color:var(--accent); }
  nav a.active { font-weight:750; }
  nav a span { min-width:0; overflow-wrap:anywhere; }
  nav a :global(svg) { flex:0 0 auto; opacity:.78; }
  nav a.active :global(svg) { opacity:1; }
  .appearance[open] { display:block; }
  .appearance { display:none; margin-top:auto; color:var(--muted); font-size:.8rem; }.appearance summary { min-height:44px; display:flex; align-items:center; cursor:pointer; }.appearance[open] summary { color:var(--text); }
  .guardrail { display:none; color:var(--muted); font-size:.75rem; margin:0; }
  .mobile-dock { position:fixed; z-index:15; left:0; right:0; bottom:0; display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); padding:.35rem max(.35rem,env(safe-area-inset-right)) max(.35rem,env(safe-area-inset-bottom)) max(.35rem,env(safe-area-inset-left)); background:color-mix(in srgb,var(--surface) 92%,transparent); border-top:1px solid var(--border); backdrop-filter:blur(18px); box-shadow:0 -8px 28px color-mix(in srgb,var(--text) 8%,transparent); }
  .mobile-dock a { min-width:0; min-height:52px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:.2rem; border-radius:.7rem; color:var(--muted); text-decoration:none; font-size:.68rem; font-weight:700; }
  .mobile-dock a.active { color:var(--accent); background:var(--accent-bg); }
  main { container:page / inline-size; min-width:0; width:100%; max-width:var(--content-max,90rem); padding:var(--page-pad); padding-left:max(var(--page-pad),env(safe-area-inset-left)); padding-right:max(var(--page-pad),env(safe-area-inset-right)); padding-bottom:max(6rem,calc(var(--page-pad) + env(safe-area-inset-bottom))); margin-inline:auto; }
  @media(min-width:1024px) {
    .app-shell { --notification-bottom-offset:1rem; grid-template-columns:12rem minmax(0,1fr); }
    .sidebar { display:flex!important;position:sticky; top:var(--global-tools-height,57px); height:calc(100dvh - var(--global-tools-height,57px)); overflow-y:auto; border-bottom:0; border-right:1px solid var(--border); }

    nav { display:grid; grid-template-columns:1fr; }
    .nav-group { grid-template-columns:1fr; }
    .guardrail,.appearance { display:block; }
    .mobile-dock { display:none; }
    main { padding-bottom:max(var(--page-pad),env(safe-area-inset-bottom)); }

  }
  @media(min-width:1024px) { .app-shell { grid-template-columns:clamp(14rem,19vw,17rem) minmax(0,1fr); }  }
  @media(min-width:1440px) { .app-shell { grid-template-columns:17rem minmax(0,1fr); } }
</style>
