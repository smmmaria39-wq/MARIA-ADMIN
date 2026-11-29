import { $, $$, debounce } from '../utils/helpers.js';
import { toggleTheme } from '../utils/storage.js';

export function initNavbar() {
  const themeButton = $('#theme-toggle');
  themeButton?.addEventListener('click', () => {
    const theme = toggleTheme();
    themeButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    themeButton.setAttribute('title', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  });
  // Use local-page navigation only. Search results are links, not HTML-injected content.
  const search = $('.navbar__search input, #global-search, [data-global-search]');
  if (search) {
    const pages = [
      ['Dashboard', 'dashboard.html'], ['Users', 'users.html'], ['Wallets', 'wallets.html'], ['Payments', 'payments.html'],
      ['Orders', 'orders.html'], ['Services', 'services.html'], ['Categories', 'categories.html'], ['Suppliers', 'suppliers.html'],
      ['Child Panels', 'child-panels.html'], ['Tickets', 'tickets.html'], ['Live Chat', 'support.html'], ['Announcements', 'announcements.html'],
      ['Account Inventory', 'admin-accounts.html'], ['API Clients', 'api-clients.html'], ['API Activity', 'api-activity.html'],
      ['Reports', 'reports.html'], ['Affiliates', 'affiliates.html'], ['Profile', 'profile.html'], ['Settings', 'settings.html']
    ];
    const renderResults = debounce(() => {
      const term = search.value.trim().toLowerCase();
      let box = $('#admin-search-results');
      if (!box) { box = document.createElement('div'); box.id = 'admin-search-results'; box.className = 'navbar-search-results'; search.parentElement?.append(box); }
      if (!term) { box.hidden = true; box.replaceChildren(); return; }
      const found = pages.filter(([name]) => name.toLowerCase().includes(term)).slice(0, 6);
      box.replaceChildren(...found.map(([name, href]) => { const a = document.createElement('a'); a.href = href; a.textContent = name; return a; }));
      if (!found.length) { const empty = document.createElement('p'); empty.textContent = 'No matching pages'; box.append(empty); }
      box.hidden = false;
    }, 120);
    search.addEventListener('input', renderResults);
    search.addEventListener('keydown', (event) => { if (event.key === 'Escape') { const box = $('#admin-search-results'); if (box) box.hidden = true; search.blur(); } });
    document.addEventListener('click', (event) => { const box = $('#admin-search-results'); if (box && !search.contains(event.target) && !box.contains(event.target)) box.hidden = true; });
  }
  $$('.navbar [data-dropdown-toggle]').forEach((button) => button.setAttribute('aria-expanded', 'false'));
}
