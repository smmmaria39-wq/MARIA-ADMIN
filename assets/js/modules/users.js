import { api } from '../utils/api.js';
import { $ } from '../utils/helpers.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';

// Store users in module scope for client-side search/filtering
let allUsers = [];

// ===============================================
// SORT USERS: NEWEST REGISTRATIONS FIRST
// ===============================================

function getUserCreatedTimestamp(user) {
  const date = user.createdAt || user.created_at || null;

  if (!date) return 0;

  const timestamp = new Date(date).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

function sortUsersNewestFirst(users) {
  return [...users].sort((a, b) => {
    return getUserCreatedTimestamp(b) - getUserCreatedTimestamp(a);
  });
}

// ===============================================
// INITIALIZE USERS PAGE
// ===============================================

export default async function initUsers() {
  const tbody = $('.datatable tbody');

  if (!tbody) return;

  try {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center">Loading users...</td>
      </tr>
    `;

    const response = await api.getUsers();

    allUsers = response.data || [];

    // Sort newest registrations first immediately after fetching
    allUsers = sortUsersNewestFirst(allUsers);

    renderUsers(allUsers);

    // Search and status filter
    const searchInput = $('#user-search');
    const statusFilter = $('#status-filter');

    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    if (statusFilter) {
      statusFilter.addEventListener('change', applyFilters);
    }

  } catch (error) {
    console.error('Error loading users:', error);

    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center text-danger">
          Failed to load users.
        </td>
      </tr>
    `;
  }
}

// ===============================================
// RENDER USERS
// Always displays newest users first.
// ===============================================

function renderUsers(usersToRender) {
  const tbody = $('.datatable tbody');

  if (!tbody) return;

  // Ensure the order is always newest-first
  const sortedUsers = sortUsersNewestFirst(usersToRender);

  if (sortedUsers.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center">
          No users found.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = sortedUsers.map(user => {

    // Phone number
    const phone = user.phoneNumber || user.phone || '';

    const cleanPhone = phone
      ? phone.replace(/\s+/g, '').replace(/^\+/, '')
      : '';

    const waLink = cleanPhone
      ? `https://wa.me/${cleanPhone}`
      : '#';

    const phoneHtml = cleanPhone
      ? `<a href="${waLink}" target="_blank" rel="noopener noreferrer" style="color: var(--primary-color); text-decoration: none;">${phone}</a>`
      : 'N/A';

    // Account information
    const accountId =
      user.accountId ||
      user.account_id ||
      'N/A';

    const status = user.status || 'active';
    const role = user.role || 'user';
    const balance = user.balance || 0;
    const createdAt = user.createdAt || user.created_at || null;

    return `
      <tr>
        <td>${user.id || 'N/A'}</td>

        <td>${user.username || 'N/A'}</td>

        <td>${user.email || 'N/A'}</td>

        <td>${phoneHtml}</td>

        <td>${accountId}</td>

        <td>${formatCurrency(balance)}</td>

        <td>
          <span class="badge badge--${status === 'active' ? 'success' : 'danger'}">
            ${status}
          </span>
        </td>

        <td>${role}</td>

        <td>${formatDate(createdAt)}</td>

        <td>
          <button
            class="btn btn--outline btn--sm"
            onclick="toggleUserStatus('${user.id}', '${status}')">

            ${status === 'active' ? 'Suspend' : 'Activate'}

          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// ===============================================
// SEARCH AND FILTER
// ===============================================

function applyFilters() {
  const searchInput = $('#user-search');
  const statusFilter = $('#status-filter');

  const searchTerm = searchInput
    ? searchInput.value.toLowerCase().trim()
    : '';

  const statusValue = statusFilter
    ? statusFilter.value
    : 'all';

  const filtered = allUsers.filter(user => {

    const username = String(user.username || '').toLowerCase();
    const email = String(user.email || '').toLowerCase();
    const id = String(user.id || '').toLowerCase();

    const accountId = String(
      user.accountId || user.account_id || ''
    ).toLowerCase();

    const phone = String(
      user.phoneNumber || user.phone || ''
    ).toLowerCase();

    const matchesSearch =
      !searchTerm ||
      username.includes(searchTerm) ||
      email.includes(searchTerm) ||
      id.includes(searchTerm) ||
      accountId.includes(searchTerm) ||
      phone.includes(searchTerm);

    const matchesStatus =
      statusValue === 'all' ||
      user.status === statusValue;

    return matchesSearch && matchesStatus;
  });

  // Search/filter results also stay newest-first
  renderUsers(sortUsersNewestFirst(filtered));
}

// ===============================================
// TOGGLE USER STATUS
// ===============================================

window.toggleUserStatus = async (userId, currentStatus) => {

  const newStatus =
    currentStatus === 'active'
      ? 'suspended'
      : 'active';

  try {
    await api.updateUserStatus(userId, newStatus);

    showToast(
      `User ${newStatus === 'active' ? 'activated' : 'suspended'} successfully`,
      'success'
    );

    // Update local user state
    const userIndex = allUsers.findIndex(
      u => String(u.id) === String(userId)
    );

    if (userIndex !== -1) {
      allUsers[userIndex].status = newStatus;
    }

    // Reapply filters and preserve newest-first order
    applyFilters();

  } catch (error) {
    console.error('Failed to update user status:', error);

    showToast(
      'Failed to update user status',
      'error'
    );
  }
};
