import { api } from '../utils/api.js';
import { showToast } from '../components/toast.js';
import { escapeHTML } from '../utils/helpers.js';
let users = [];
export default async function initApiClients() {
  const body = document.getElementById('api-client-body'); if (!body) return;
  try {
    const response = await api.getUsers(); users = Array.isArray(response?.data) ? response.data : [];
    const keyed = users.filter((user) => Boolean(user.apiKey));
    const total = document.getElementById('api-client-total'), keyCount = document.getElementById('api-client-keyed'), orderCount = document.getElementById('api-client-orders');
    if (total) total.textContent = users.length;
    if (keyCount) keyCount.textContent = keyed.length;
    if (orderCount) orderCount.textContent = '—'; // API-order metrics need a backend activity endpoint.
    const search = document.getElementById('api-client-search'), filter = document.getElementById('api-client-filter');
    search?.addEventListener('input', render); filter?.addEventListener('change', render); render();
  } catch (error) { body.innerHTML = `<tr><td colspan="5">${escapeHTML(error.message)}</td></tr>`; showToast(error.message, 'error'); }
}
function render() {
  const body = document.getElementById('api-client-body'); if (!body) return;
  const query = (document.getElementById('api-client-search')?.value || '').trim().toLowerCase();
  const filter = document.getElementById('api-client-filter')?.value || 'all';
  const rows = users.filter((user) => (!query || [user.id, user.username, user.email].join(' ').toLowerCase().includes(query)) && (filter === 'all' || (filter === 'keyed' ? Boolean(user.apiKey) : !user.apiKey)));
  body.innerHTML = rows.length ? rows.map((user) => `<tr><td>${escapeHTML(user.id)}</td><td>${escapeHTML(user.username || '—')}</td><td>${escapeHTML(user.email || '—')}</td><td><span class="badge badge--${user.apiKey ? 'success' : 'warning'}">${user.apiKey ? 'Key present · masked' : 'No key'}</span></td><td>${escapeHTML(user.status || 'active')}</td></tr>`).join('') : '<tr><td colspan="5">No matching clients.</td></tr>';
}
