let deferredPrompt = null;
export function initPWA() {
  const installControls = document.querySelectorAll('[data-pwa-install]');
  installControls.forEach((button) => { button.hidden = true; button.addEventListener('click', installApp); });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); deferredPrompt = event;
    installControls.forEach((button) => { button.hidden = false; });
    document.dispatchEvent(new CustomEvent('admin:pwa-install-available'));
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null; installControls.forEach((button) => { button.hidden = true; });
    document.dispatchEvent(new CustomEvent('admin:pwa-installed'));
  });
  document.documentElement.classList.toggle('standalone-app', isStandalone());
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js', { scope: './' })
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) document.dispatchEvent(new CustomEvent('admin:pwa-update-ready')); });
        });
      }).catch((error) => console.warn('PWA service worker registration failed:', error)));
  }
  window.promptSMMMARIAInstall = installApp;
}
export function isStandalone() { return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true; }
export async function installApp() {
  if (!deferredPrompt) return { outcome: 'unavailable' };
  deferredPrompt.prompt(); const choice = await deferredPrompt.userChoice; deferredPrompt = null;
  document.querySelectorAll('[data-pwa-install]').forEach((button) => { button.hidden = true; });
  return choice;
}
export function canInstall() { return Boolean(deferredPrompt); }
