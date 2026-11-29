import { $$ } from '../utils/helpers.js';
import { showToast } from '../components/toast.js';
import { api } from '../utils/api.js';
export default async function initProfile() {
  const tabs = $$('.settings-card .tab');
  tabs.forEach((tab) => tab.addEventListener('click', () => { tabs.forEach((t) => t.classList.remove('active')); tab.classList.add('active'); }));
  const form = document.querySelector('.settings-content form'); if (!form) return;
  const fields = { fullname: form.querySelector('[name="fullname"],#fullname'), username: form.querySelector('[name="username"],#username'), country: form.querySelector('[name="country"],#country'), phone: form.querySelector('[name="phone"],#phone') };
  try {
    const response = await api.getMe(); const user = response?.data?.user || response?.data || response?.user || response;
    Object.entries(fields).forEach(([key, element]) => { if (element && user?.[key] != null) element.value = user[key]; });
  } catch (error) { showToast(`Could not load profile: ${error.message}`, 'error'); }
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); const payload = {};
    Object.entries(fields).forEach(([key, element]) => { if (element) payload[key] = element.value.trim(); });
    const button = form.querySelector('[type="submit"]'); if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
    try { await api.updateProfile(payload); showToast('Profile updated successfully.', 'success'); }
    catch (error) { showToast(`Profile update failed: ${error.message}`, 'error'); }
    finally { if (button) { button.disabled = false; button.removeAttribute('aria-busy'); } }
  });
}
