<script lang="ts">
  import { page } from '$app/stores';
  import { afterNavigate } from '$app/navigation';
  import { navItems } from '$lib/shell/navigation';
  import AppearanceControls from '$lib/shell/AppearanceControls.svelte';
  import '$lib/shell/appearance.css';
  import { onMount } from 'svelte';
  import { brand, loadBrand } from '$lib/brand';
  onMount(loadBrand);
  let menuOpen = false;
  let menuButton: HTMLButtonElement;
  afterNavigate(() => { menuOpen = false; });
</script>

<svelte:head>
  <title>{$brand.portalName}</title>
  <meta name="description" content={$brand.description} />
</svelte:head>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && menuOpen) { menuOpen = false; menuButton?.focus(); } }} />
<a class="skip-link" href="#main-content">Skip to content</a>
<div class="app-shell">
  <aside class="sidebar" aria-label="{$brand.shortName} navigation">
    <div class="brand-row">
      <a class="brand" href="/today" aria-label="{$brand.shortName} Today"><span class="mark">{$brand.mark}</span><span><strong>{$brand.shortName}</strong><small>{$brand.tagline}</small></span></a>
      <button bind:this={menuButton} class="menu-toggle" type="button" aria-controls="main-navigation" aria-expanded={menuOpen} onclick={() => menuOpen = !menuOpen}>{menuOpen ? 'Close' : 'Menu'}</button>
    </div>
    <AppearanceControls />
    <nav id="main-navigation" class:open={menuOpen} aria-label="Main sections">
      {#each navItems as item}
        <a class:active={$page.url.pathname === item.href} aria-current={$page.url.pathname === item.href ? 'page' : undefined} href={item.href} title={item.description}><span>{item.label}</span></a>
      {/each}
    </nav>
    <p class="guardrail">{$brand.guardrail}</p>
  </aside>
  <main id="main-content" tabindex="-1"><slot /></main>
</div>

<style>
  .skip-link { position:fixed; top:.5rem; left:.5rem; transform:translateY(-200%); z-index:20; padding:.75rem; background:var(--surface); border:2px solid var(--focus); }
  .skip-link:focus { transform:none; }
  .app-shell { min-height:100dvh; display:grid; grid-template-columns:minmax(0,1fr); }
  .sidebar { min-width:0; padding:var(--space); padding-top:max(var(--space),env(safe-area-inset-top)); padding-left:max(var(--space),env(safe-area-inset-left)); display:flex; flex-direction:column; gap:var(--space); background:var(--surface); border-bottom:1px solid var(--border); }
  .brand-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.5rem; }
  .brand { display:flex; gap:.65rem; align-items:center; min-height:44px; color:var(--text); text-decoration:none; }
  .mark { flex-shrink:0; width:2.5rem; height:2.5rem; border-radius:.8rem; display:grid; place-items:center; font-weight:800; background:var(--accent); color:var(--on-accent); }
  .brand strong,.brand small { display:block; }
  .brand small { font-size:.8rem; color:var(--muted); }
  .menu-toggle { padding:.5rem .75rem; border:1px solid var(--border); border-radius:.6rem; color:var(--text); background:var(--surface-alt); cursor:pointer; }
  nav { display:none; gap:.3rem; grid-template-columns:repeat(2,minmax(0,1fr)); }
  nav.open { display:grid; }
  nav a { display:flex; align-items:center; min-height:44px; padding:var(--control-pad); border:1px solid transparent; border-radius:.65rem; color:var(--muted); text-decoration:none; }
  nav a:hover,nav a.active { background:var(--accent-bg); border-color:var(--border); color:var(--accent); }
  nav a.active { font-weight:750; }
  .guardrail { display:none; color:var(--muted); font-size:.8rem; margin-top:auto; }
  main { min-width:0; width:100%; max-width:var(--content-max,90rem); padding:var(--page-pad); padding-left:max(var(--page-pad),env(safe-area-inset-left)); padding-right:max(var(--page-pad),env(safe-area-inset-right)); padding-bottom:max(var(--page-pad),env(safe-area-inset-bottom)); margin-inline:auto; }
  @media(min-width:768px) {
    .app-shell { grid-template-columns:12rem minmax(0,1fr); }
    .sidebar { position:sticky; top:0; height:100dvh; overflow-y:auto; border-bottom:0; border-right:1px solid var(--border); }
    .menu-toggle { display:none; }
    nav,nav.open { display:grid; grid-template-columns:1fr; }
    .guardrail { display:block; }
    .brand { font-size:.9rem; gap:.4rem; }
  }
  @media(min-width:1024px) { .app-shell { grid-template-columns:clamp(14rem,19vw,17rem) minmax(0,1fr); } .brand { font-size:1rem; gap:.65rem; } }
  @media(min-width:1440px) { .app-shell { grid-template-columns:17rem minmax(0,1fr); } }
</style>
