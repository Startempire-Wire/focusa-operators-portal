<script lang="ts">
  import { onMount } from 'svelte';
  let ready = false;
  let theme = 'light';
  let density = 'spaced';
  let themeOverride: string | null = null;
  function apply() {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090f18' : '#f4f7fa');
  }
  function choose(kind: 'theme' | 'density', value: string) {
    if (kind === 'theme') { theme = value; themeOverride = value; } else density = value;
    try { localStorage.setItem(`sl-${kind}`, value); } catch { /* Session controls still work. */ }
    apply();
  }
  onMount(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function restore() {
      let savedTheme: string | null = null, savedDensity: string | null = null;
      try { savedTheme = localStorage.getItem('sl-theme'); savedDensity = localStorage.getItem('sl-density'); } catch {}
      themeOverride = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : null;
      theme = themeOverride ?? (media.matches ? 'dark' : 'light');
      density = savedDensity === 'compact' ? 'compact' : 'spaced';
      apply();
    }
    const osChange = () => { if (!themeOverride) { theme = media.matches ? 'dark' : 'light'; apply(); } };
    const storageChange = (e: StorageEvent) => { if (e.key === null || ['sl-theme','sl-density'].includes(e.key)) restore(); };
    restore(); ready = true; media.addEventListener('change', osChange); window.addEventListener('storage', storageChange);
    return () => { media.removeEventListener('change', osChange); window.removeEventListener('storage', storageChange); };
  });
</script>
<div class="appearance-controls" aria-label="Appearance">
  <fieldset disabled={!ready}><legend>Theme</legend><div class="choices">
    <button type="button" aria-pressed={theme === 'light'} onclick={() => choose('theme','light')}>Light</button>
    <button type="button" aria-pressed={theme === 'dark'} onclick={() => choose('theme','dark')}>Dark</button>
  </div></fieldset>
  <fieldset disabled={!ready}><legend>Layout</legend><div class="choices">
    <button type="button" aria-pressed={density === 'compact'} onclick={() => choose('density','compact')}>Compact</button>
    <button type="button" aria-pressed={density === 'spaced'} onclick={() => choose('density','spaced')}>Spaced</button>
  </div></fieldset>
</div>
<style>
  .appearance-controls { display:grid; grid-template-columns:1fr 1fr; gap:.5rem; }
  fieldset { min-width:0; margin:0; padding:0; border:0; }
  legend { font-size:.8rem; color:var(--muted); margin-bottom:.25rem; }
  .choices { display:flex; flex-wrap:wrap; border:1px solid var(--border); border-radius:.65rem; padding:2px; gap:2px; }
  button { flex:1 1 4rem; padding:.35rem; font-size:.875rem; border:0; border-radius:.45rem; background:transparent; color:var(--text); cursor:pointer; }
  fieldset:disabled button { opacity:.5; cursor:wait; }
  button[aria-pressed='true'] { background:var(--accent); color:var(--on-accent); font-weight:750; }
  @media(min-width:768px) { .appearance-controls { grid-template-columns:1fr; } }
</style>
