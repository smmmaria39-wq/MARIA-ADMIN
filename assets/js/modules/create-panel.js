import { api } from '../utils/api.js';
import { showToast } from '../components/toast.js';
export default async function initCreatePanel() {
  const form = document.getElementById('createPanelForm'); if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const panelName = document.getElementById('panelName')?.value.trim();
    const ownerId = document.getElementById('ownerId')?.value.trim();
    const subdomain = document.getElementById('subdomain')?.value.trim().toLowerCase();
    const plan = document.getElementById('plan')?.value;
    const adminUsername = document.getElementById('adminUsername')?.value.trim() || undefined;
    const adminPassword = document.getElementById('adminPassword')?.value || undefined;
    if (!panelName || !ownerId || !subdomain) { showToast('Complete the required fields.', 'warning'); return; }
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain)) { showToast('Subdomain may contain lowercase letters, numbers and hyphens.', 'warning'); return; }
    const button = form.querySelector('[type="submit"]'); const original = button?.textContent;
    if (button) { button.disabled = true; button.textContent = 'Creating panel…'; button.setAttribute('aria-busy', 'true'); }
    try {
      const response = await api.adminCreateChildPanel({ panelName, ownerId, subdomain, plan, ...(adminUsername ? { adminUsername } : {}), ...(adminPassword ? { adminPassword } : {}) });
      const data = response?.data || {};
      showToast(`Child panel created${data.subdomain ? `: ${data.subdomain}` : ''}.`, 'success', 4000);
      location.href = 'child-panels.html';
    } catch (error) { showToast(error.message || 'Panel creation failed. Check owner ID and subdomain.', 'error'); }
    finally { if (button) { button.disabled = false; button.textContent = original || 'Create Panel'; button.removeAttribute('aria-busy'); } }
  });
}
