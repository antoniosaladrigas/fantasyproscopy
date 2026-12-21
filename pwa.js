// Registers the service worker and offers installation on supporting browsers.
const DISMISS_KEY = 'pulseInstallDismissed';
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
document.documentElement.classList.toggle('is-standalone', standalone);

// Skip the worker on local dev servers (unless ?sw is set) so edits show up immediately.
const localDev = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw');
if ('serviceWorker' in navigator && !localDev) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

function installBanner(onInstall) {
  if (standalone || localStorage.getItem(DISMISS_KEY) || document.querySelector('.install-banner')) return;
  const banner = document.createElement('div');
  banner.className = 'install-banner';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Install app');
  banner.innerHTML = `<img src="/icons/icon-192.png" alt="" width="40" height="40"><div><strong>Get the Fantasy Pulse app</strong><small>${onInstall ? 'Install for full-screen, faster access.' : 'Tap Share, then “Add to Home Screen”.'}</small></div>${onInstall ? '<button type="button" class="primary" data-install>Install</button>' : ''}<button type="button" class="install-close" aria-label="Dismiss install prompt">×</button>`;
  banner.addEventListener('click', async event => {
    if (event.target.closest('[data-install]')) { await onInstall(); banner.remove(); }
    if (event.target.closest('.install-close')) { localStorage.setItem(DISMISS_KEY, '1'); banner.remove(); }
  });
  document.body.append(banner);
}

addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installBanner(async () => { event.prompt(); await event.userChoice.catch(() => {}); });
});
addEventListener('appinstalled', () => document.querySelector('.install-banner')?.remove());

// iOS Safari has no install event; show a short hint on phones only.
if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent) && matchMedia('(max-width: 760px)').matches) {
  setTimeout(() => installBanner(null), 2500);
}
