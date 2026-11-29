import { $, $$ } from '../utils/helpers.js';
import { storage } from '../utils/storage.js';

export function initSidebar() {
  const app = $('.app-container');
  const sidebar = $('#sidebar') || $('.sidebar');
  const collapse = $('#collapse-btn');
  const toggle = $('#mobile-menu-toggle');
  const overlay = $('#sidebar-overlay');
  if (!app || !sidebar) return;

  const current = location.pathname.split('/').pop() || 'dashboard.html';
  $$('.sidebar__link[href]').forEach((link) => {
    const href = link.getAttribute('href')?.split('/').pop();
    const isCurrent = href === current;
    link.closest('.sidebar__item')?.classList.toggle('active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });

  const collapsed = storage.get('admin_sidebar_collapsed', false) === true;
  app.classList.toggle('sidebar-collapsed', collapsed);
  if (collapse) collapse.setAttribute('aria-expanded', String(!collapsed));

  const closeDrawer = () => {
    app.classList.remove('sidebar-open');
    overlay?.classList.remove('active');
    toggle?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  };
  const openDrawer = () => {
    app.classList.add('sidebar-open');
    overlay?.classList.add('active');
    toggle?.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
  };
  collapse?.addEventListener('click', () => {
    app.classList.toggle('sidebar-collapsed');
    const nextCollapsed = app.classList.contains('sidebar-collapsed');
    storage.set('admin_sidebar_collapsed', nextCollapsed);
    collapse.setAttribute('aria-expanded', String(!nextCollapsed));
    collapse.setAttribute('aria-label', nextCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
  });
  toggle?.addEventListener('click', () => app.classList.contains('sidebar-open') ? closeDrawer() : openDrawer());
  overlay?.addEventListener('click', closeDrawer);
  sidebar.addEventListener('click', (event) => { if (event.target.closest('a[href]') && matchMedia('(max-width: 900px)').matches) closeDrawer(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeDrawer(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 900) closeDrawer(); }, { passive: true });
  return { openDrawer, closeDrawer };
}
