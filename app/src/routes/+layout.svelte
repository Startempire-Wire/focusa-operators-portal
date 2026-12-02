<script lang="ts">
  import { page } from '$app/stores';
  import { navItems } from '$lib/shell/navigation';
</script>

<svelte:head>
  <title>Focusa Portal</title>
  <meta name="description" content="Focusa Portal private assistant preview" />
</svelte:head>

<div class="app-shell">
  <aside class="sidebar" aria-label="Focusa Portal navigation">
    <a class="brand" href="/today" aria-label="Focusa Portal Today">
      <span class="mark">SL</span>
      <span><strong>Focusa Portal</strong><small>Private partner PWA</small></span>
    </a>
    <nav>
      {#each navItems as item}
        <a class:active={$page.url.pathname === item.href || ($page.url.pathname === '/' && item.href === '/today')} href={item.href} title={item.description}>
          <span>{item.label}</span>
        </a>
      {/each}
    </nav>
    <div class="guardrail">Cloudflare Access preview · no live sends · no private connector exposure</div>
  </aside>

  <main>
    <slot />
  </main>
</div>

<style>
  :global(*) { box-sizing: border-box; }
  :global(html) { color-scheme: dark; background: #070a11; }
  :global(body) { margin: 0; min-height: 100vh; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #eef4ff; background: radial-gradient(circle at top left, rgba(123, 245, 207, 0.18), transparent 30rem), radial-gradient(circle at top right, rgba(185, 164, 255, 0.2), transparent 28rem), #070a11; }
  :global(a) { color: inherit; }
  .app-shell { min-height: 100vh; display: grid; grid-template-columns: 280px minmax(0, 1fr); }
  .sidebar { position: sticky; top: 0; height: 100vh; padding: 1.25rem; border-right: 1px solid rgba(255,255,255,.1); background: rgba(7,10,17,.72); backdrop-filter: blur(20px); display: flex; flex-direction: column; gap: 1.5rem; }
  .brand { display: flex; gap: .85rem; align-items: center; text-decoration: none; }
  .mark { width: 2.6rem; height: 2.6rem; border-radius: 1rem; display: grid; place-items: center; font-weight: 800; background: linear-gradient(135deg, #9df2d8, #bba7ff); color: #071018; }
  .brand strong, .brand small { display: block; }
  .brand small { color: #9fb0c8; margin-top: .1rem; }
  nav { display: grid; gap: .35rem; }
  nav a { text-decoration: none; padding: .85rem 1rem; border-radius: 1rem; color: #b9c7dc; border: 1px solid transparent; }
  nav a:hover, nav a.active { color: #fff; border-color: rgba(255,255,255,.12); background: rgba(255,255,255,.07); }
  .guardrail { margin-top: auto; color: #9fb0c8; font-size: .82rem; line-height: 1.45; padding: .9rem; border: 1px solid rgba(255,255,255,.1); border-radius: 1rem; background: rgba(255,255,255,.04); }
  main { min-width: 0; padding: clamp(1.25rem, 3vw, 3rem); }
  @media (max-width: 820px) { .app-shell { grid-template-columns: 1fr; } .sidebar { position: static; height: auto; } nav { grid-template-columns: repeat(3, 1fr); } main { padding: 1rem; } }
</style>
