<script lang="ts">
 import {onMount,tick,untrack} from 'svelte';
 import {Dialog,Popover} from 'bits-ui';
 import {BookOpen,Search,MessageCircle,Palette,X,Minus} from '@lucide/svelte';
 import GuideView from './GuideReader.svelte';
 import {DEFAULT_GUIDE,interpolateGuideText,type PortalGuide} from '../../../../shared/portal-guide.mjs';
 import AppearanceControls from '$lib/shell/AppearanceControls.svelte';
 import {lazyConnection,guidePath} from './lazy-connection.mjs';
 import type {UtilityLoader,UtilityComponent} from './context';
 let {fullPage=false,showBrand=true,assistantName='Your assistant',businessName='Your business',portalName,guide,guideHref='/user-guide.html',navigationKey='',loadSearch,loadChat,chatRequest=0,mobileNavigation=false}: {fullPage?:boolean;showBrand?:boolean;assistantName?:string;businessName?:string;portalName?:string;guide?:PortalGuide;guideHref?:string;navigationKey?:string;loadSearch?:UtilityLoader;loadChat?:UtilityLoader;chatRequest?:number;mobileNavigation?:boolean}=$props();
 // Factories are supplied by this installation, never discovered from a global account.
 const searchConnection=untrack(()=>lazyConnection(loadSearch)),chatConnection=untrack(()=>lazyConnection(loadChat));
 let guideOpen=$state(false),searchOpen=$state(false),themeOpen=$state(false),chatOpen=$state(false),chatStarted=$state(false);
 let searchView=$state<UtilityComponent|null>(null),chatView=$state<UtilityComponent|null>(null);
 let searchLoading=$state(false),chatLoading=$state(false),searchError=$state(false),chatError=$state(false);
 let toolbar:HTMLElement,talkButton:HTMLButtonElement;
 let dock=$state<HTMLElement>();
 let seenChatRequest=0;
 let previousNavigation=untrack(()=>navigationKey);
 $effect(()=>{if(navigationKey!==previousNavigation){previousNavigation=navigationKey;guideOpen=false;themeOpen=false;void openSearch(false);}});
 const safeGuide=$derived(guidePath(guideHref));
 const guideTitle=$derived(interpolateGuideText((guide??DEFAULT_GUIDE).title,{portalName,assistantName,businessName}));
 $effect(()=>{if(chatRequest>seenChatRequest){seenChatRequest=chatRequest;void openChat();}});
 async function openSearch(value:boolean){
  searchOpen=value;
  if(!value){searchView=null;return;}
  searchLoading=true;searchError=false;
  try {const view=await searchConnection.open();if(searchOpen)searchView=view;}
  catch{searchError=true;}finally{searchLoading=false;}
 }
 async function openChat(){
  chatStarted=true;chatOpen=true;chatLoading=true;chatError=false;
  try{chatView=await chatConnection.open();}
  catch{chatError=true;}finally{chatLoading=false;}
  await tick();dock?.focus({preventScroll:true});
 }
 function minimize(){chatOpen=false;talkButton?.focus({preventScroll:true});}
 onMount(()=>{
  const update=()=>{
   const root=document.documentElement,viewport=window.visualViewport;
   root.style.setProperty('--global-tools-height',`${toolbar.getBoundingClientRect().height}px`);
   root.style.setProperty('--utility-viewport-height',`${Math.min(window.innerHeight,viewport?.height??window.innerHeight)}px`);
   root.style.setProperty('--utility-keyboard-inset',`${Math.max(0,window.innerHeight-(viewport?.height??window.innerHeight)-(viewport?.offsetTop??0))}px`);
  };
  update();const observer=new ResizeObserver(update);observer.observe(toolbar);
  window.addEventListener('resize',update);window.visualViewport?.addEventListener('resize',update);window.visualViewport?.addEventListener('scroll',update);
  return()=>{observer.disconnect();window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',update);for(const key of ['--global-tools-height','--utility-viewport-height','--utility-keyboard-inset'])document.documentElement.style.removeProperty(key);};
 });
</script>
<div class="global-tools" bind:this={toolbar} role="group" aria-label="Office tools">
 {#if showBrand}<span class="business-name" title={portalName||assistantName}>{portalName||assistantName}</span>{/if}
 <div class="tool-buttons">
  <Dialog.Root bind:open={guideOpen}>
   <Dialog.Trigger class="utility-button"><BookOpen size={18} aria-hidden="true"/><span>Guide</span></Dialog.Trigger>
   <Dialog.Portal><Dialog.Overlay class="utility-overlay"/><Dialog.Content class="utility-dialog guide-dialog">
    <div class="utility-heading"><div><Dialog.Title class="utility-title">{guideTitle}</Dialog.Title><Dialog.Description class="utility-description">Read the guide without leaving your work.</Dialog.Description></div><Dialog.Close class="utility-icon" aria-label="Close guide"><X size={20}/></Dialog.Close></div>
    <div class="utility-guide-body">{#if guide?.mode==='legacy'}<iframe title={guideTitle} src={safeGuide}></iframe>{:else}<GuideView {guide} {portalName} {assistantName} {businessName}/>{/if}</div>
   </Dialog.Content></Dialog.Portal>
  </Dialog.Root>
  <Dialog.Root bind:open={searchOpen} onOpenChange={value=>void openSearch(value)}>
   <Dialog.Trigger class="utility-button"><Search size={18} aria-hidden="true"/><span>Search</span></Dialog.Trigger>
   <Dialog.Portal><Dialog.Overlay class="utility-overlay"/><Dialog.Content class="utility-dialog search-dialog">
    <div class="utility-heading"><div><Dialog.Title class="utility-title">Search your office</Dialog.Title><Dialog.Description class="utility-description">Look through records connected to this business.</Dialog.Description></div><Dialog.Close class="utility-icon" aria-label="Close search"><X size={20}/></Dialog.Close></div>
    <div class="utility-search-body">
     {#if searchLoading}<p role="status">Opening your search…</p>
     {:else if searchError}<p role="status">Search could not open. Close this window and try again. Your records have not changed.</p>
     {:else if searchView}{@const SearchView=searchView.component}<SearchView {...searchView.props}/>
     {:else}<p>Search is not connected for this office yet. No other business's records are searched.</p>{/if}
    </div>
   </Dialog.Content></Dialog.Portal>
  </Dialog.Root>
  <button class="utility-button" bind:this={talkButton} aria-label={`Talk with ${assistantName}`} aria-expanded={chatOpen} aria-controls="global-assistant-window" onclick={()=>void openChat()}><MessageCircle size={18} aria-hidden="true"/><span>Talk</span></button>
  </div>
 <div class="appearance-slot"><Popover.Root bind:open={themeOpen}><Popover.Trigger class="appearance-trigger" aria-label="Appearance: theme and spacing" title="Appearance"><Palette size={16} strokeWidth={1.6} aria-hidden="true"/></Popover.Trigger><Popover.Portal><Popover.Content aria-label="Appearance choices" class="utility-appearance" sideOffset={8} align="end"><h2>Make yourself comfortable</h2><p>These choices apply only to your browser.</p><AppearanceControls/><Popover.Close class="appearance-done">Done</Popover.Close></Popover.Content></Popover.Portal></Popover.Root>
 </div>
</div>
{#if chatStarted}
 <!-- Deliberately retain one mounted conversation when minimized or navigating. No draft copying. -->
 <section id="global-assistant-window" class="assistant-dock" class:route-conversation={fullPage} class:with-mobile-navigation={mobileNavigation} class:minimized={!chatOpen} aria-label={`Talk with ${assistantName}`} aria-hidden={!chatOpen} inert={!chatOpen} tabindex="-1" bind:this={dock} onkeydown={event=>{if(event.key==='Escape'){event.stopPropagation();minimize();}}}>
  <header class="dock-heading"><strong><MessageCircle size={18} aria-hidden="true"/>Talk with {assistantName}</strong><div><button class="utility-icon" onclick={minimize} aria-label="Minimize conversation"><Minus size={19}/></button><button class="utility-icon" onclick={minimize} aria-label="Close conversation window; keep draft"><X size={19}/></button></div></header>
  <div class="dock-body">
   {#if chatView}{@const ChatView=chatView.component}<ChatView {...chatView.props}/>
   {:else if chatLoading}<p class="connection-note" role="status">Opening your conversation…</p>
   {:else if chatError}<p class="connection-note" role="status">The conversation could not open. Use Talk to try again. Nothing was sent.</p>
   {:else}<div class="connection-note"><h2>Your assistant is not connected yet</h2><p>No message can be sent from this office. Your setup operator must connect and check your own assistant. No other business's conversation is used.</p></div>{/if}
  </div>
 </section>
{/if}
<style>
 .global-tools{position:sticky;top:0;z-index:25;display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-height:46px;padding:.05rem max(.5rem,env(safe-area-inset-right)) .35rem max(.75rem,env(safe-area-inset-left));border-bottom:1px solid var(--border);background:color-mix(in srgb,var(--surface) 96%,transparent);backdrop-filter:blur(12px);color:var(--text)}
 .appearance-slot{flex:0 0 44px;display:flex;align-items:center;margin-left:.35rem}
 :global(.appearance-trigger){width:44px;min-width:44px;min-height:44px!important;display:inline-flex;align-items:center;justify-content:center;border:0;background:transparent;color:var(--muted);opacity:.7;padding:0;cursor:pointer}
 :global(.appearance-trigger:hover),:global(.appearance-trigger[data-state="open"]){opacity:1;color:var(--text)}
 .business-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8rem;color:var(--muted);font-weight:600}.tool-buttons{display:flex;flex-shrink:0;gap:.2rem;align-items:center}
 :global(.utility-button),:global(.utility-icon){display:inline-flex;align-items:center;justify-content:center;gap:.4rem;min-width:44px;min-height:44px!important;border:1px solid transparent;background:transparent;color:var(--text);border-radius:.65rem;font:inherit;font-size:.8rem;padding:.35rem .6rem;cursor:pointer;white-space:nowrap}
 :global(.utility-button:hover),:global(.utility-icon:hover),:global(.utility-button[data-state='open']){background:var(--accent-bg);color:var(--accent)}
 :global(.utility-icon){padding:.5rem;flex:0 0 44px}
 :global(.utility-overlay){position:fixed;inset:0;z-index:70;background:color-mix(in srgb,#07101d 55%,transparent);backdrop-filter:blur(3px)}
 :global(.utility-dialog){position:fixed;z-index:71;top:50%;left:50%;transform:translate(-50%,-50%);width:min(64rem,calc(100vw - 1rem));height:min(50rem,calc(100dvh - 2rem));min-width:0;display:flex;flex-direction:column;border:1px solid var(--border);border-radius:var(--business-card-radius,1rem);background:var(--surface);color:var(--text);box-shadow:0 24px 80px #0005;overflow:hidden}
 .utility-heading{display:flex;flex:0 0 auto;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem 1rem;border-bottom:1px solid var(--border)}
 :global(.utility-title){font-family:'Office Color Emoji','Inter',sans-serif;font-size:1.1rem;font-weight:750;margin:0;line-height:1.4}:global(.utility-description){font-size:.85rem;color:var(--muted);margin:.2rem 0 0;line-height:1.5}
 .utility-guide-body{overflow:auto;min-height:0;flex:1}.utility-guide-body:has(iframe){display:flex;overflow:hidden}iframe{display:block;border:0;width:100%;flex:1;min-height:0;background:var(--surface)}.utility-search-body{overflow:auto;min-height:0;padding:var(--card-pad);flex:1}
 :global(.utility-appearance){z-index:72;width:min(24rem,calc(100vw - 1rem));max-height:calc(100dvh - 5rem);overflow:auto;padding:1rem;border:1px solid var(--border);border-radius:.85rem;background:var(--surface);color:var(--text);box-shadow:0 12px 36px #0003}
 :global(.utility-appearance h2){font-size:1rem;margin:0}:global(.utility-appearance p){font-size:.85rem;color:var(--muted);margin:.4rem 0 1rem;line-height:1.5}:global(.appearance-done){display:block;margin-top:1rem;min-height:44px;padding:.5rem .9rem;border:1px solid var(--border);border-radius:.6rem;background:var(--surface-alt);color:var(--text);font:inherit;cursor:pointer}
 .assistant-dock{position:fixed;z-index:50;right:max(.75rem,env(safe-area-inset-right));bottom:calc(max(.75rem,env(safe-area-inset-bottom)) + var(--utility-keyboard-inset,0px));width:min(28rem,calc(100% - 1.5rem));height:min(40rem,calc(var(--utility-viewport-height,100dvh) - var(--global-tools-height,57px) - 1.5rem));min-height:0;border:1px solid var(--border);border-radius:1rem;background:var(--surface);color:var(--text);box-shadow:0 16px 70px #0004;display:flex;flex-direction:column;overflow:hidden}.assistant-dock.minimized{display:none}
 .dock-heading{display:flex;flex:0 0 auto;align-items:center;justify-content:space-between;gap:.25rem;padding:.25rem .4rem .25rem .8rem;border-bottom:1px solid var(--border);background:var(--surface-alt)}.dock-heading strong{display:flex;align-items:center;gap:.45rem;font-size:.9rem;min-width:0;overflow-wrap:anywhere}.dock-heading strong :global(svg){flex-shrink:0}.dock-heading>div{display:flex;flex-shrink:0}.dock-body{min-height:0;flex:1;overflow:auto}.connection-note{padding:1rem;font-size:.95rem;line-height:1.6}.connection-note h2{font-size:1.1rem}
 /* Display containment only. The injected component retains all sending/history/retry logic. */
 .dock-body :global(.conversation){min-height:100%!important;height:100%;max-height:100%;border:0!important;border-radius:0!important;box-shadow:none!important;grid-template-rows:auto minmax(0,1fr) auto!important}
 .dock-body :global(.chat-header){min-height:0!important;padding:.5rem .65rem!important;gap:.4rem!important}.dock-body :global(.chat-header .identity h1){font-size:1rem!important}.dock-body :global(.messages){min-height:0;overflow:auto;padding:.75rem!important}.dock-body :global(.welcome h2){font-size:1.2rem!important}.dock-body :global(.welcome p){font-size:.9rem}.dock-body :global(.composer-wrap){padding:.5rem!important}.dock-body :global(.composer-meta){flex-wrap:wrap}.dock-body :global(.composer-meta>span){display:none}.dock-body :global(.conversation button){min-height:44px!important}.dock-body :global(textarea){font-size:1rem!important;max-height:7rem}
 @media(max-width:767px){.business-name{display:none}.global-tools{justify-content:center;padding-inline:.35rem}.tool-buttons{width:auto;flex:1 1 auto;justify-content:space-evenly}.assistant-dock{right:.5rem;width:calc(100% - 1rem);bottom:calc(max(.5rem,env(safe-area-inset-bottom)) + var(--utility-keyboard-inset,0px));height:min(38rem,calc(var(--utility-viewport-height,100dvh) - var(--global-tools-height,57px) - 1rem))}.assistant-dock.with-mobile-navigation{bottom:calc(4.5rem + env(safe-area-inset-bottom) + var(--utility-keyboard-inset,0px));height:min(38rem,calc(var(--utility-viewport-height,100dvh) - var(--global-tools-height,57px) - 5rem - env(safe-area-inset-bottom)))}:global(.utility-button){padding:.5rem;font-size:.8rem;gap:.3rem}.utility-heading{padding:.6rem}.dock-heading strong{font-size:.82rem}}
 @media(max-width:359px){:global(.utility-button){flex-direction:column;gap:.1rem;padding:.25rem .4rem;font-size:.7rem}.global-tools{min-height:57px}}

 @media(max-width:600px){.utility-guide-body :global(.guide-view.reading-tools){margin:0;padding:1rem;max-width:none;border:0;box-shadow:none}.utility-guide-body :global(.guide-view.reading-tools .hero){display:none}}
</style>
