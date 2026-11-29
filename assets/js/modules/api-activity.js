import { showToast } from '../components/toast.js';

// Backend currently exposes no API request-log endpoint. This page must not infer request
// logs from orders; doing so would present misleading monitoring data to administrators.
export default async function initApiActivity() {
  const body = document.getElementById('api-activity-body');
  if (!body) return;
  ['api-activity-total', 'api-activity-completed', 'api-activity-failed'].forEach((id) => { const node = document.getElementById(id); if (node) node.textContent = '—'; });
  body.replaceChildren();
  const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 6;
  cell.className = 'text-center text-muted';
  cell.textContent = 'API request logging is not available in the current backend. These metrics will appear after an API activity-log endpoint is implemented.';
  row.append(cell); body.append(row);
  showToast('API activity logs are not yet supported by the backend.', 'warning', 5000);
}
