import { $$ } from '../utils/helpers.js';
import { showToast } from '../components/toast.js';
import { storage } from '../utils/storage.js';
export default async function initSettings() {
  const tabs = $$('.settings-card .tab');
  tabs.forEach((tab) => tab.addEventListener('click', () => { tabs.forEach((item) => item.classList.remove('active')); tab.classList.add('active'); }));
  const form = document.querySelector('.settings-content form');
  if (form) form.addEventListener('submit', (event) => {
    event.preventDefault();
    // This project backend currently has no admin settings save endpoint.
    // Only local UI preferences are stored here; server settings are not faked.
    const theme = document.documentElement.getAttribute('data-theme');
    storage.set('smmmaria_admin_theme', theme);
    showToast('Local appearance preference saved. Server settings are not connected yet.', 'warning', 4500);
  });
}
