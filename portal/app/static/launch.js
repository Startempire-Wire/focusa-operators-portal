/* Branding only; no records, credentials, or offline execution queue. */
(() => {
  if (navigator.standalone === true) document.documentElement.dataset.standalone = 'true';
  const dismiss = () => {
    const screen = document.getElementById('launch-screen');
    if (!screen || screen.hidden) return;
    screen.classList.add('leaving');
    setTimeout(() => { screen.hidden = true; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
  };
  if (document.documentElement.dataset.appReady === 'true') dismiss();
  else window.addEventListener('operating-partner:ready', dismiss, { once: true });
  // Never let a branding layer hide an error or trap navigation.
  setTimeout(dismiss, 3000);
})();
