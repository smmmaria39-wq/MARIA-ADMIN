import { api } from '../utils/api.js';
import { $, escapeHTML } from '../utils/helpers.js';
import { formatCurrency } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';

let activeUserId = null;
let userRows = [];
export default async function initWallets() {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6">Loading wallet accounts…</td></tr>';
  try {
    const response = await api.getUsers(); userRows = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []);
    renderWallets(userRows);
    const search = $('#wallet-search, #user-search'); search?.addEventListener('input', () => renderWallets(userRows.filter((u) => [u.username, u.email, u.id].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())));
  } catch (error) { tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Wallet data could not be loaded.</td></tr>'; showToast(error.message, 'error'); }
  const form = $('#adjustWalletForm'); form?.addEventListener('submit', saveWalletAdjust);
}
function renderWallets(users) {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  if (!users.length) { tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No user wallets found.</td></tr>'; return; }
  tbody.innerHTML = users.map((user) => `<tr><td>${escapeHTML(user.username || user.email || user.id)}</td><td>${formatCurrency(user.balance || 0)}</td><td>${formatCurrency(user.deposits || 0)}</td><td>${formatCurrency(user.spent || 0)}</td><td>${formatCurrency(user.refunds || 0)}</td><td><button type="button" class="btn btn--outline btn--sm" data-adjust-user="${escapeHTML(user.id)}">Adjust Balance</button></td></tr>`).join('');
  tbody.querySelectorAll('[data-adjust-user]').forEach((button) => button.addEventListener('click', () => openAdjustModal(button.dataset.adjustUser)));
}
function openAdjustModal(userId) {
  activeUserId = userId;
  const modal = $('#adjustWalletModal');
  const user = userRows.find((item) => String(item.id) === String(userId));
  const title = modal?.querySelector('[data-user-name]'); if (title) title.textContent = user?.username || user?.email || userId;
  modal?.classList.add('active'); modal?.setAttribute('aria-hidden', 'false');
  $('#adjustAmount')?.focus();
}
async function saveWalletAdjust(event) {
  event?.preventDefault?.();
  if (!activeUserId) { showToast('Select a user first.', 'error'); return; }
  const amount = Number($('#adjustAmount')?.value);
  const action = $('#adjustAction')?.value;
  const note = $('#adjustNote')?.value?.trim() || '';
  if (!Number.isFinite(amount) || amount <= 0) { showToast('Enter an amount greater than zero.', 'warning'); return; }
  if (!['add', 'subtract'].includes(action)) { showToast('Select Add or Deduct.', 'warning'); return; }
  if (!note) { showToast('Please provide an adjustment reason.', 'warning'); return; }
  const form = $('#adjustWalletForm'), button = form?.querySelector('[type="submit"]');
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  try {
    await api.adjustWallet(activeUserId, amount, action, note);
    showToast(`Wallet ${action === 'add' ? 'credited' : 'debited'} successfully.`, 'success');
    $('#adjustWalletModal')?.classList.remove('active'); $('#adjustWalletModal')?.setAttribute('aria-hidden', 'true');
    form?.reset(); activeUserId = null;
    const response = await api.getUsers(); userRows = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []); renderWallets(userRows);
  } catch (error) { showToast(error.message || 'Wallet adjustment failed.', 'error'); }
  finally { if (button) { button.disabled = false; button.removeAttribute('aria-busy'); } }
}
window.openAdjustModal = openAdjustModal;
window.saveWalletAdjust = saveWalletAdjust;
