// Browser-owned installation event only; no credentials, storage or offline jobs.
(() => {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    window.operatingPartnerInstallPrompt = event;
    window.dispatchEvent(new Event('operating-partner:install-ready'));
  });
  window.addEventListener('appinstalled', () => {
    window.operatingPartnerInstallPrompt = null;
    window.dispatchEvent(new Event('operating-partner:installed'));
  });
})();
