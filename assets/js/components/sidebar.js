// Sidebar component — preserves the existing desktop layout.
import { $ } from '../utils/helpers.js';
import { storage } from '../utils/storage.js';
export function initSidebar() {
 const app = $('.app-container'); if (!app) return;
 const collapse = $('#collapse-btn'), mobile = $('#mobile-menu-toggle'), overlay = $('#sidebar-overlay');
 try { if (storage.get('admin_sidebar_collapsed') === true) app.classList.add('sidebar-collapsed'); } catch {}
 const closeMobile = () => { app.classList.remove('sidebar-open'); overlay?.classList.remove('active'); mobile?.setAttribute('aria-expanded','false'); };
 if (collapse && !collapse.dataset.sidebarBound) { collapse.dataset.sidebarBound='1'; collapse.addEventListener('click',()=>{app.classList.toggle('sidebar-collapsed'); try {storage.set('admin_sidebar_collapsed',app.classList.contains('sidebar-collapsed'));}catch{} collapse.setAttribute('aria-expanded',String(!app.classList.contains('sidebar-collapsed')));}); }
 if (mobile && !mobile.dataset.sidebarBound) { mobile.dataset.sidebarBound='1'; mobile.addEventListener('click',()=>{const open=!app.classList.contains('sidebar-open'); app.classList.toggle('sidebar-open',open); overlay?.classList.toggle('active',open); mobile.setAttribute('aria-expanded',String(open));}); }
 if (overlay && !overlay.dataset.sidebarBound) { overlay.dataset.sidebarBound='1'; overlay.addEventListener('click',closeMobile); }
 document.addEventListener('keydown',e=>{if(e.key==='Escape') closeMobile();});
 // Highlight the current page without changing markup or layout.
 const page = location.pathname.split('/').pop(); document.querySelectorAll('.sidebar__item').forEach(item=>{const link=item.querySelector('.sidebar__link[href]'); if(link && link.getAttribute('href')?.split('/').pop()===page) item.classList.add('active');});
 document.querySelectorAll('.sidebar__link').forEach(link=>{if(!link.dataset.sidebarCloseBound){link.dataset.sidebarCloseBound='1';link.addEventListener('click',()=>{if(matchMedia('(max-width: 900px)').matches)closeMobile();});}});
}
