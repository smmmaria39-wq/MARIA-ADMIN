import { api } from '../utils/api.js';
import { $, escapeHTML } from '../utils/helpers.js';
import { showToast } from '../components/toast.js';
let allServices = [];
let categories = [];
export default async function initCategories() {
  const tbody = $('.datatable tbody'), search = $('#catSearchInput'), supplierFilter = $('#supplierFilter');
  if (!tbody) return;
  search?.addEventListener('input', renderTable); supplierFilter?.addEventListener('change', renderTable);
  try {
    const [categoryResponse, serviceResponse] = await Promise.all([api.getCategories(), api.getServices()]);
    categories = Array.isArray(categoryResponse?.data) ? categoryResponse.data : (Array.isArray(categoryResponse) ? categoryResponse : []);
    allServices = Array.isArray(serviceResponse?.data) ? serviceResponse.data : (Array.isArray(serviceResponse) ? serviceResponse : []);
    window._adminCategories = categories;
    if (supplierFilter) {
      const suppliers = [...new Set(allServices.map((service) => String(service.supplierId || service.supplierName || 'Unknown')))];
      supplierFilter.replaceChildren(new Option('All Suppliers', ''));
      suppliers.forEach((supplier) => supplierFilter.add(new Option(supplier, supplier)));
    }
    renderTable();
  } catch (error) { tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${escapeHTML(error.message || 'Failed to load categories.')}</td></tr>`; showToast(error.message, 'error'); }
}
function renderTable() {
  const tbody = $('.datatable tbody'); if (!tbody) return;
  const term = ($('#catSearchInput')?.value || '').trim().toLowerCase(), supplier = $('#supplierFilter')?.value || '';
  const filtered = categories.filter((category) => String(category.name || 'Uncategorized').toLowerCase() !== 'uncategorized')
    .filter((category) => String(category.name || '').toLowerCase().includes(term))
    .filter((category) => !supplier || allServices.some((service) => service.category === category.name && String(service.supplierId || service.supplierName || 'Unknown') === supplier));
  if (!filtered.length) { tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No categories match your filters.</td></tr>'; return; }
  tbody.innerHTML = filtered.map((category) => {
    const name = String(category.name || 'Uncategorized');
    const encoded = encodeURIComponent(name);
    return `<tr><td class="category-name">${escapeHTML(name)}</td><td>${Number(category.serviceCount) || 0}</td><td><span class="badge badge--success">Visible</span></td><td>${Number(category.sortOrder) || 0}</td><td><div class="table-actions"><button class="btn btn--primary btn--sm" data-view-category="${escapeHTML(encoded)}">View</button><button class="btn btn--outline btn--sm" data-edit-category="${escapeHTML(encoded)}">Edit</button><button class="btn btn--danger btn--sm" data-delete-category="${escapeHTML(encoded)}">Delete</button></div></td></tr>`;
  }).join('');
  tbody.querySelectorAll('[data-view-category]').forEach((button) => button.addEventListener('click', () => viewServicesInCategory(button.dataset.viewCategory)));
  tbody.querySelectorAll('[data-edit-category]').forEach((button) => button.addEventListener('click', () => editCategory(button.dataset.editCategory)));
  tbody.querySelectorAll('[data-delete-category]').forEach((button) => button.addEventListener('click', () => deleteCategory(button.dataset.deleteCategory)));
}
function viewServicesInCategory(encodedName) {
  const name = decodeURIComponent(encodedName || ''), modal = $('#catServicesModal'), body = $('#catModalBody'), title = $('#catModalTitle');
  if (!modal || !body) { showToast('Category services modal is missing.', 'error'); return; }
  if (title) title.textContent = `Services in: ${name}`;
  const matches = allServices.filter((service) => service.category === name);
  if (!matches.length) { body.textContent = 'No services found in this category.'; }
  else {
    body.innerHTML = matches.map((service) => `<div class="category-service-row"><div><p>${escapeHTML(service.name || 'Unnamed service')}</p><small>ID: ${escapeHTML(service.supplierServiceId || String(service.id || '').slice(0, 8))}</small></div><button type="button" class="btn btn--danger btn--sm" data-delete-service="${escapeHTML(service.id)}">Delete</button></div>`).join('');
    body.querySelectorAll('[data-delete-service]').forEach((button) => button.addEventListener('click', () => deleteService(button.dataset.deleteService, button)));
  }
  modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false');
}
window.closeCatModal = () => { const modal = $('#catServicesModal'); modal?.classList.remove('active'); modal?.setAttribute('aria-hidden', 'true'); };
async function editCategory(encodedName) {
  const oldName = decodeURIComponent(encodedName || ''), nextName = prompt('Enter new category name:', oldName)?.trim();
  if (!nextName || nextName === oldName) return;
  if (nextName.length > 120) { showToast('Category names must be 120 characters or fewer.', 'warning'); return; }
  try { await api.updateCategory(oldName, { name: nextName }); showToast('Category renamed.', 'success'); await initCategories(); }
  catch (error) { showToast(error.message || 'Category update failed.', 'error'); }
}
async function deleteCategory(encodedName) {
  const name = decodeURIComponent(encodedName || '');
  if (!confirm(`Delete “${name}” and all services assigned to it? This cannot be undone.`)) return;
  try { await api.deleteCategory(name); showToast('Category and its services deleted.', 'success'); await initCategories(); }
  catch (error) { showToast(error.message || 'Category deletion failed.', 'error'); }
}
async function deleteService(id, button) {
  if (!confirm('Permanently delete this service?')) return;
  if (button) button.disabled = true;
  try { await api.deleteService(id); allServices = allServices.filter((service) => String(service.id) !== String(id)); button?.closest('.category-service-row')?.remove(); showToast('Service deleted.', 'success'); renderTable(); }
  catch (error) { showToast(error.message || 'Service deletion failed.', 'error'); if (button) button.disabled = false; }
}
window.viewServicesInCategory = viewServicesInCategory;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
window.deleteService = deleteService;
