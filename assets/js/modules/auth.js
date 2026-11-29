import { api } from '../utils/api.js';
import { showToast } from '../components/toast.js';
import { ADMIN_ROLES, TOKEN_KEY } from '../utils/constants.js';

export async function handleLogin(event) {
  event?.preventDefault?.();
  const identifierEl = document.getElementById('email') || document.getElementById('identifier');
  const passwordEl = document.getElementById('password');
  const form = event?.currentTarget || identifierEl?.form;
  const identifier = identifierEl?.value?.trim();
  const password = passwordEl?.value;
  if (!identifier || !password) { showToast('Enter your username/email and password.', 'warning'); return false; }
  const button = form?.querySelector('[type="submit"]');
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  try {
    const response = await api.login(identifier, password);
    const payload = response?.data || response;
    const token = payload?.token;
    const user = payload?.user;
    if (!token || !user) throw new Error('The login response was incomplete. Contact support.');
    if (!ADMIN_ROLES.includes(String(user.role || '').toLowerCase())) { showToast('Access denied. This account is not an administrator.', 'error'); return false; }
    localStorage.setItem(TOKEN_KEY, token);
    showToast('Login successful.', 'success', 1600);
    location.replace('dashboard.html');
    return true;
  } catch (error) {
    console.warn('Admin login failed:', error);
    showToast(error.message || 'Unable to sign in.', 'error');
    return false;
  } finally { if (button) { button.disabled = false; button.removeAttribute('aria-busy'); } }
}
export function handleLogout(event) {
  event?.preventDefault?.();
  try { localStorage.removeItem(TOKEN_KEY); } catch (_) {}
  location.replace('login.html');
}
