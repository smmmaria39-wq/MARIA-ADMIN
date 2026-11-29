import { api } from '../utils/api.js';
import { $, escapeHTML, safeUrl } from '../utils/helpers.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';
let supplierCache = [];
export default async function initSuppliers() {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="8">Loading suppliers…</td></tr>';
  try {
    const response = await api.getSuppliers(); supplierCache = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []);
    if (!supplierCache.length) { tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No suppliers found. Click Add Supplier to start.</td></tr>'; return; }
    tbody.innerHTML = supplierCache.map((supplier) => {
      const link = safeUrl(supplier.apiUrl);
      return `<tr><td>${escapeHTML(supplier.name || 'Unknown')}</td><td>${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer" class="text-link">${escapeHTML(link.slice(0, 36))}${link.length > 36 ? '…' : ''}</a>` : '—'}</td><td>${formatCurrency(supplier.balance || 0)}</td><td>${Number(supplier.serviceCount || 0)}</td><td>${Number(supplier.priority || 1)}</td><td><span class="badge badge--${supplier.status === 'active' ? 'success' : 'danger'}">${escapeHTML(supplier.status || 'unknown')}</span></td><td>${formatDate(supplier.lastSync)}</td><td><div class="table-actions"><button type="button" class="btn btn--outline btn--sm" data-balance="${escapeHTML(supplier.id)}">Check Balance</button><button type="button" class="btn btn--outline btn--sm" data-sync="${escapeHTML(supplier.id)}" data-name="${escapeHTML(supplier.name || '')}">Sync Selected</button><button type="button" class="btn btn--outline btn--sm" data-sync-all="${escapeHTML(supplier.id)}">Sync All</button><button type="button" class="btn btn--danger btn--sm" data-delete="${escapeHTML(supplier.id)}">Delete</button></div></td></tr>`;
    }).join('');
    tbody.querySelectorAll('[data-balance]').forEach((b) => b.addEventListener('click', () => checkBalance(b.dataset.balance, b)));
    tbody.querySelectorAll('[data-sync]').forEach((b) => b.addEventListener('click', () => openSyncModal(b.dataset.sync, b.dataset.name)));
    tbody.querySelectorAll('[data-sync-all]').forEach((b) => b.addEventListener('click', () => syncAllServices(b.dataset.syncAll, b)));
    tbody.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => deleteSupplier(b.dataset.delete, b)));
  } catch (error) { tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger">${escapeHTML(error.message)}</td></tr>`; showToast(error.message, 'error'); }
  $('#addSupplierForm')?.addEventListener('submit', saveSupplier);
}
async function saveSupplier(event) {
  event?.preventDefault();
  const name = $('#supplierName')?.value.trim(), apiUrl = $('#supplierApiUrl')?.value.trim(), apiKey = $('#supplierApiKey')?.value.trim();
  if (!name || !apiUrl || !apiKey || !safeUrl(apiUrl)) { showToast('Enter a supplier name, valid HTTPS/HTTP API URL and API key.', 'warning'); return; }
  const form = $('#addSupplierForm'), button = form?.querySelector('[type="submit"]'); if (button) button.disabled = true;
  try { await api.addSupplier({ name, apiUrl, apiKey }); showToast('Supplier added.', 'success'); $('#addSupplierModal')?.classList.remove('active'); form?.reset(); await initSuppliers(); }
  catch (error) { showToast(error.message || 'Supplier creation failed.', 'error'); }
  finally { if (button) button.disabled = false; }
}
async function syncAllServices(id, button) {
  if (button) button.disabled = true;
  try { await api.syncSupplierServices(id, { type: 'all' }); showToast('Supplier service sync completed.', 'success'); await initSuppliers(); }
  catch (error) { showToast(error.message || 'Supplier sync failed.', 'error'); }
  finally { if (button) button.disabled = false; }
}
async function openSyncModal(id, name) {
  const modal = $('#syncServicesModal'), idInput = $('#syncSupplierId'), nameEl = $('#syncSupplierName'), select = $('#syncCategory');
  if (!modal || !idInput) { showToast('Sync modal is missing.', 'error'); return; }
  idInput.value = id; if (nameEl) nameEl.textContent = name || 'Supplier';
  const categoryRadio = document.querySelector('input[name="syncMethod"][value="category"]'); if (categoryRadio) categoryRadio.checked = true;
  toggleSyncMethod('category'); if ($('#syncServiceId')) $('#syncServiceId').value = '';
  if (select) {
    select.replaceChildren(new Option('Loading categories…', ''));
    try { const response = await api.getSupplierCategories(id); const cats = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []); select.replaceChildren(new Option(cats.length ? 'Select a category' : 'No categories found', '')); cats.forEach((cat) => select.add(new Option(String(cat), String(cat)))); }
    catch (error) { select.replaceChildren(new Option('Unable to load categories', '')); showToast(error.message, 'error'); }
  }
  modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false');
}
function toggleSyncMethod(method) {
  const category = $('#syncCategoryGroup'), service = $('#syncServiceIdGroup');
  if (category) category.style.display = method === 'category' ? '' : 'none';
  if (service) service.style.display = method === 'service' ? '' : 'none';
}
async function submitSelectedSync() {
  const supplierId = $('#syncSupplierId')?.value, method = document.querySelector('input[name="syncMethod"]:checked')?.value;
  if (!supplierId || !['category', 'service'].includes(method)) { showToast('Choose a sync method.', 'warning'); return; }
  const payload = method === 'category' ? { type: 'category', category: $('#syncCategory')?.value } : { type: 'service', serviceId: $('#syncServiceId')?.value.trim() };
  if (!payload.category && !payload.serviceId) { showToast(method === 'category' ? 'Select a category.' : 'Enter a supplier service ID.', 'warning'); return; }
  const button = $('#submitSelectedSyncBtn'); if (button) button.disabled = true;
  try { await api.syncSupplierServices(supplierId, payload); showToast('Selected services synced.', 'success'); $('#syncServicesModal')?.classList.remove('active'); await initSuppliers(); }
  catch (error) { showToast(error.message || 'Selected sync failed.', 'error'); }
  finally { if (button) button.disabled = false; }
}
async function checkBalance(id, button) {
  if (button) button.disabled = true;
  try { const response = await api.checkSupplierBalance(id); const balance = response?.data?.balance ?? response?.balance; showToast(`Supplier balance: ${formatCurrency(balance)}`, 'success'); await initSuppliers(); }
  catch (error) { showToast(error.message || 'Balance check failed.', 'error'); }
  finally { if (button) button.disabled = false; }
}
async function deleteSupplier(id, button) {
  if (!confirm('Delete this supplier and its synced services? This action may be irreversible.')) return;
  if (button) button.disabled = true;
  try { await api.deleteSupplier(id); showToast('Supplier deleted.', 'success'); await initSuppliers(); }
  catch (error) { showToast(error.message || 'Supplier deletion failed.', 'error'); if (button) button.disabled = false; }
}
window.saveSupplier = saveSupplier; window.syncAllServices = syncAllServices; window.openSyncModal = openSyncModal; window.toggleSyncMethod = toggleSyncMethod; window.submitSelectedSync = submitSelectedSync; window.checkBalance = checkBalance; window.deleteSupplier = deleteSupplier;
