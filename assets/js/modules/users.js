import { api } from '../utils/api.js';
import { $, escapeHTML } from '../utils/helpers.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';
let allUsers = [];
export default async function initUsers() {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="10">Loading users…</td></tr>';
  try {
    const response = await api.getUsers(); allUsers = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []);
    renderUsers(allUsers);
    $('#user-search')?.addEventListener('input', applyFilters); $('#status-filter')?.addEventListener('change', applyFilters);
  } catch (error) { tbody.innerHTML = '<tr><td colspan="10" class="text-center text-danger">Users failed to load.</td></tr>'; showToast(error.message, 'error'); }
}
function renderUsers(rows) {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="10" class="text-center">No users found.</td></tr>'; return; }
  tbody.innerHTML = rows.map((user) => {
    const rawPhone = String(user.phoneNumber || user.phone || '');
    const phone = rawPhone.replace(/[^\d]/g, '');
    const phoneHtml = phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">${escapeHTML(rawPhone)}</a>` : 'N/A';
    const status = String(user.status || 'active').toLowerCase();
    const role = String(user.role || 'user');
    const id = escapeHTML(user.id || 'N/A');
    return `<tr><td>${id}</td><td>${escapeHTML(user.username || 'N/A')}</td><td>${escapeHTML(user.email || 'N/A')}</td><td>${phoneHtml}</td><td>${escapeHTML(user.accountId || user.account_id || 'N/A')}</td><td>${formatCurrency(user.balance || 0)}</td><td><span class="badge badge--${status === 'active' ? 'success' : 'danger'}">${escapeHTML(status)}</span></td><td>${escapeHTML(role)}</td><td>${formatDate(user.createdAt)}</td><td><button type="button" class="btn btn--outline btn--sm" data-user-status="${id}" data-status="${escapeHTML(status)}">${status === 'active' ? 'Suspend' : 'Activate'}</button></td></tr>`;
  }).join('');
  tbody.querySelectorAll('[data-user-status]').forEach((button) => button.addEventListener('click', () => toggleUserStatus(button.dataset.userStatus, button.dataset.status, button)));
}
function applyFilters() {
  const term = ($('#user-search')?.value || '').trim().toLowerCase(), status = $('#status-filter')?.value || 'all';
  renderUsers(allUsers.filter((user) => (!term || [user.username, user.email, user.id, user.accountId, user.account_id, user.phone, user.phoneNumber].join(' ').toLowerCase().includes(term)) && (status === 'all' || String(user.status || 'active').toLowerCase() === status)));
}
async function toggleUserStatus(userId, currentStatus, button) {
  const next = currentStatus === 'active' ? 'suspended' : 'active';
  if (!confirm(`${next === 'suspended' ? 'Suspend' : 'Activate'} this user?`)) return;
  if (button) button.disabled = true;
  try { await api.updateUserStatus(userId, next); const user = allUsers.find((item) => String(item.id) === String(userId)); if (user) user.status = next; showToast(`User ${next} successfully.`, 'success'); applyFilters(); }
  catch (error) { showToast(error.message || 'Failed to update user status.', 'error'); if (button) button.disabled = false; }
}
window.toggleUserStatus = toggleUserStatus;
