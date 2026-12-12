/* Before-paint appearance only. No credentials or user records are read. */
(() => {
  const root = document.documentElement;
  let theme, density;
  try { theme = localStorage.getItem('sl-theme'); density = localStorage.getItem('sl-density'); } catch {}
  root.dataset.theme = theme === 'light' || theme === 'dark' ? theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.density = density === 'compact' ? 'compact' : 'spaced';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', root.dataset.theme === 'dark' ? '#090f18' : '#f4f7fa');
})();
