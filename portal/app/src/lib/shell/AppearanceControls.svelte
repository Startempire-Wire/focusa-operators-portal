<script lang="ts">
  import { onMount } from 'svelte';
  import {Sun,Moon,Monitor} from '@lucide/svelte';
  let {themeOnly=false,compact=false}:{themeOnly?:boolean;compact?:boolean}=$props();
  type Mode = 'light' | 'dark' | 'system';
  type Density = 'compact' | 'spaced';
  let ready = $state(false);
  let mode = $state<Mode>('system');
  let density = $state<Density>('spaced');
  let systemDark = false;
  const isMode = (value: unknown): value is Mode => ['light', 'dark', 'system'].includes(String(value));
  function apply() {
    const theme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090f18' : '#f4f7fa');
  }
  function choose(kind: 'theme' | 'density', value: Mode | Density) {
    if (kind === 'theme' && isMode(value)) mode = value;
    else if (value === 'compact' || value === 'spaced') density = value;
    try { localStorage.setItem(`sl-${kind}`, value); } catch { /* Session controls still work. */ }
    apply();
    // Storage events only reach OTHER tabs. Keep sidebar/settings in sync here,
    // including when device storage is unavailable. These are display choices.
    window.dispatchEvent(new CustomEvent('operating-partner:appearance', { detail: { mode, density } }));
  }
  onMount(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function restore() {
      let savedTheme: string | null = null, savedDensity: string | null = null;
      try { savedTheme = localStorage.getItem('sl-theme'); savedDensity = localStorage.getItem('sl-density'); } catch {}
      mode = isMode(savedTheme) ? savedTheme : 'system';
      density = savedDensity === 'compact' ? 'compact' : 'spaced';
      systemDark = media.matches;
      apply();
    }
    const osChange = () => { systemDark = media.matches; if (mode === 'system') apply(); };
    const storageChange = (e: StorageEvent) => { if (e.key === null || ['sl-theme','sl-density'].includes(e.key)) restore(); };
    const localChange = (event: Event) => {
      const value = (event as CustomEvent).detail;
      if (!value || !isMode(value.mode) || !['compact','spaced'].includes(value.density)) return;
      mode = value.mode; density = value.density; apply();
    };
    restore(); ready = true;
    media.addEventListener('change', osChange);
    window.addEventListener('storage', storageChange);
    window.addEventListener('operating-partner:appearance', localChange);
    return () => {
      media.removeEventListener('change', osChange);
      window.removeEventListener('storage', storageChange);
      window.removeEventListener('operating-partner:appearance', localChange);
    };
  });
</script>
<div class="appearance-controls" class:compact aria-label="Appearance">
  <fieldset disabled={!ready}><legend>Theme</legend><div class="choices">
    <button type="button" aria-pressed={mode === 'light'} onclick={() => choose('theme','light')}><Sun size={16} aria-hidden="true"/>Light</button>
    <button type="button" aria-pressed={mode === 'dark'} onclick={() => choose('theme','dark')}><Moon size={16} aria-hidden="true"/>Dark</button>
    <button type="button" aria-pressed={mode === 'system'} onclick={() => choose('theme','system')}><Monitor size={16} aria-hidden="true"/>System</button>
  </div></fieldset>
  {#if !themeOnly}<fieldset disabled={!ready}><legend>Layout</legend><div class="choices">
    <button type="button" aria-pressed={density === 'compact'} onclick={() => choose('density','compact')}>Compact</button>
    <button type="button" aria-pressed={density === 'spaced'} onclick={() => choose('density','spaced')}>Spacious</button>
  </div></fieldset>{/if}
</div>
<style>
  .appearance-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr)); gap:1rem; min-width:0; }
  fieldset { min-width:0; margin:0; padding:0; border:0; }
  legend { font-size:.8rem; color:var(--muted); margin-bottom:.35rem; }
  .choices { display:flex; flex-wrap:wrap; border:1px solid var(--border); border-radius:.65rem; padding:2px; gap:2px; }
  button { display:inline-flex;align-items:center;justify-content:center;gap:.35rem;flex:1 1 max-content; min-width:44px; min-inline-size:max-content; white-space:nowrap; overflow-wrap:normal; min-height:44px; padding:.35rem; font-size:.875rem; border:0; border-radius:.45rem; background:transparent; color:var(--text); cursor:pointer; }
  fieldset:disabled button { opacity:.5; cursor:wait; }
  button[aria-pressed='true'] { background:var(--accent); color:var(--on-accent); font-weight:750; }
  .appearance-controls.compact{display:block}.compact legend{font-weight:650;font-size:.75rem;margin:0 .5rem 0 0;color:var(--muted)}.compact fieldset{display:flex;align-items:center;gap:.4rem}.compact .choices{flex-wrap:nowrap;background:var(--surface)}.compact button{min-height:44px!important;min-width:0;flex:0 0 auto;font-size:.82rem;padding:.4rem .6rem}.compact button[aria-pressed='true']{background:var(--accent-bg);color:var(--accent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 30%,transparent)}
</style>
