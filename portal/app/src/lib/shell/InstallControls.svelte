<script lang="ts">
  import {onMount} from 'svelte';
  import {portalProfile,portalBrandStatus} from '$lib/portal/installation';
  type InstallEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
  type InstallWindow=Window & {operatingPartnerInstallPrompt?:InstallEvent|null};
  let prompt=$state<InstallEvent|null>(null),installed=$state(false),waiting=$state(false),notice=$state('');
  onMount(()=>{
    const w=window as InstallWindow;
    const update=()=>{prompt=w.operatingPartnerInstallPrompt??null;installed=window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator & {standalone?:boolean}).standalone===true};
    const completed=()=>{installed=true;prompt=null;notice='The office app was added to this device.'};
    update();window.addEventListener('operating-partner:install-ready',update);window.addEventListener('operating-partner:installed',completed);
    return()=>{window.removeEventListener('operating-partner:install-ready',update);window.removeEventListener('operating-partner:installed',completed)};
  });
  async function install(){
    const event=prompt;if(!event||waiting)return;waiting=true;notice='';
    try{await event.prompt();const choice=await event.userChoice;notice=choice.outcome==='accepted'?'The install request was accepted. Check your device for the office app icon.':'Installation was dismissed. You can still use the portal in this browser.'}
    catch{notice='Installation could not be opened. Use your browser’s install or Add to Home Screen command.'}
    finally{(window as InstallWindow).operatingPartnerInstallPrompt=null;prompt=null;waiting=false}
  }
</script>
<section class="install-card" aria-labelledby="install-title">
  <div class="heading"><img src={portalProfile.logo} width="56" height="56" alt="" /><h2 id="install-title">{portalProfile.portalName||portalProfile.assistantName} on this device</h2></div>
  <p>Your saved business name and logo are used for new install requests. An existing home-screen app may keep its old name or icon until the browser updates it or you install it again.</p>
  {#if installed}<p>You're using the installed office app.</p>{:else if prompt}<button onclick={install} disabled={waiting||!portalBrandStatus.ready}>Install {portalProfile.portalName||portalProfile.assistantName}</button>{:else}<p><strong>iPhone/iPad:</strong> open this portal in Safari, choose Share, then Add to Home Screen.</p><p><strong>Android/desktop:</strong> choose Install app or Add to Home Screen in your browser's menu when offered.</p>{/if}
  {#if notice}<p role="status">{notice}</p>{/if}
</section>
<style>.install-card{max-width:42rem;margin-bottom:1.5rem;padding:clamp(1rem,3vw,1.5rem);border:1px solid var(--border);border-radius:1rem;background:var(--surface);min-width:0}.heading{display:flex;flex-wrap:wrap;align-items:center;gap:1rem}.heading img{flex:none;border-radius:.8rem}.heading h2{margin:0;font-size:1.4rem;flex:1 1 14rem;min-width:0;overflow-wrap:anywhere}p{color:var(--muted);line-height:1.5;overflow-wrap:anywhere}button{font:inherit;background:var(--accent);color:var(--on-accent);border:1px solid var(--border);border-radius:.65rem;min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere;padding:.7rem 1rem;cursor:pointer}button:disabled{opacity:.65}</style>
