import { api } from '../utils/api.js';
import { formatCurrency } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';
export default async function initPanelDetails() {
  const panelId = new URLSearchParams(location.search).get('id');
  if (!panelId) { location.replace('child-panels.html'); return; }
  const title = document.getElementById('panelTitle'), status = document.getElementById('statStatus'), users = document.getElementById('statUsers'), orders = document.getElementById('statOrders'), balance = document.getElementById('statBalance'), button = document.getElementById('suspendBtn');
  try {
    const response = await api.getChildPanelDetails(panelId); const panel = response?.data || response;
    const info = panel?.info || {}, stats = panel?.statistics || {};
    if (title) title.textContent = info.panelName || 'Panel Details';
    if (status) { status.replaceChildren(); const badge = document.createElement('span'); badge.className = `badge badge--${info.status === 'active' ? 'success' : 'danger'}`; badge.textContent = info.status || 'unknown'; status.append(badge); }
    if (users) users.textContent = Number(stats.totalUsers || 0).toLocaleString();
    if (orders) orders.textContent = Number(stats.totalOrders || 0).toLocaleString();
    if (balance) balance.textContent = formatCurrency(info.balance || 0);
    if (button) {
      const suspended = info.status === 'suspended'; button.textContent = suspended ? 'Activate' : 'Suspend'; button.classList.toggle('btn--danger', !suspended); button.classList.toggle('btn--success', suspended);
      button.addEventListener('click', async () => {
        const next = suspended ? 'active' : 'suspended'; if (!confirm(`${next === 'suspended' ? 'Suspend' : 'Activate'} this child panel?`)) return;
        button.disabled = true;
        try { await api.updateChildPanelStatus(panelId, next); showToast(`Panel ${next}.`, 'success'); location.reload(); }
        catch (error) { showToast(error.message || 'Status update failed.', 'error'); button.disabled = false; }
      });
    }
  } catch (error) { showToast(error.message || 'Panel details failed to load.', 'error'); }
}
