// SMMMARIA Admin bootstrapping: page guard, shared UI, page module, PWA.
import { initTheme } from './utils/storage.js';
import { initSidebar } from './components/sidebar.js';
import { initNavbar } from './components/navbar.js';
import { initModals } from './components/modal.js';
import { initToasts } from './components/toast.js';
import { initFooter } from './components/footer.js';
import { initDropdowns } from './components/dropdown.js';
import { showPageSkeleton, hidePageSkeleton } from './components/loader.js';
import { handleLogin, handleLogout } from './modules/auth.js';
import { initPWA } from './utils/pwa.js';

window.handleLogin = handleLogin;
window.handleLogout = handleLogout;

const publicPages = new Set(['login.html', '404.html', 'index.html', '']);
const pageFile = location.pathname.split('/').pop().toLowerCase();
const token = (() => { try { return localStorage.getItem('smmmaria_token'); } catch (_) { return null; } })();
if (!publicPages.has(pageFile) && !token) location.replace('login.html');

const aliases = { 'admin-chat': 'chat', 'create-child-panel': 'create-panel', 'child-panel-details': 'panel-details', 'child-panel-wallet': 'panel-wallet' };
const boot = async () => {
  if (!publicPages.has(pageFile) && !token) return;
  initTheme();
  initSidebar();
  initNavbar();
  initModals();
  initToasts();
  initFooter();
  initDropdowns();
  initPWA();

  const requested = document.body.dataset.page;
  const moduleName = aliases[requested] || requested;
  if (!moduleName || moduleName === 'login') { hidePageSkeleton(); return; }
  showPageSkeleton();
  try {
    const pageModule = await import(`./modules/${moduleName}.js`);
    if (typeof pageModule.default === 'function') await pageModule.default();
    else throw new Error(`Page module '${moduleName}' has no initializer.`);
  } catch (error) {
    console.error(`Admin page initialization failed (${moduleName}):`, error);
    const main = document.querySelector('.content-area');
    if (main && !main.querySelector('[data-module-error]')) {
      const notice = document.createElement('section'); notice.className = 'card load-error'; notice.dataset.moduleError = 'true'; notice.setAttribute('role', 'alert');
      const title = document.createElement('h2'); title.textContent = 'This page could not load';
      const message = document.createElement('p'); message.textContent = error?.message || 'An unexpected error occurred.';
      const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'btn btn--primary'; retry.textContent = 'Reload page'; retry.addEventListener('click', () => location.reload());
      notice.append(title, message, retry); main.prepend(notice);
    }
  } finally { hidePageSkeleton(); }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
