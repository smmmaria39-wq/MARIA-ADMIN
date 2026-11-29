import { api } from '../utils/api.js';
import { escapeHTML, safeUrl } from '../utils/helpers.js';
import { formatCurrency } from '../utils/formatter.js';
export default async function initChildPanels() {
  const tbody = document.querySelector('.table tbody'); if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="8">Loading child panels…</td></tr>';
  try {
    const response = await api.getChildPanels(); const panels = Array.isArray(response?.data) ? response.data : [];
    if (!panels.length) { tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No child panels created yet.</td></tr>'; return; }
    tbody.innerHTML = panels.map((panel) => {
      const info = panel.info || {}, id = info.panelId || panel.id || '';
      const domain = String(info.subdomain || '').trim().toLowerCase();
      const url = /^[a-z0-9-]+$/.test(domain) ? safeUrl(`https://${domain}.smmmaria.com`) : '';
      const owner = info.ownerUsername || String(info.ownerId || '').slice(0, 8) || 'N/A';
      return `<tr><td><strong>${escapeHTML(info.panelName || 'N/A')}</strong></td><td>${escapeHTML(owner)}</td><td>${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-link">${escapeHTML(domain)}.smmmaria.com</a>` : '—'}</td><td class="text-gold">${formatCurrency(info.balance || 0)}</td><td>${Number(panel.statistics?.totalUsers || 0)}</td><td><span class="badge badge--${info.status === 'active' ? 'success' : 'danger'}">${escapeHTML(info.status || 'unknown')}</span></td><td>${escapeHTML(info.plan || 'N/A')}</td><td><a href="child-panel-details.html?id=${encodeURIComponent(id)}" class="btn btn--outline btn--sm">Details</a></td></tr>`;
    }).join('');
  } catch (error) { tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger">${escapeHTML(error.message || 'Failed to load panels.')}</td></tr>`; }
}
