import { $ } from '../utils/helpers.js';
export function initBreadcrumb(pageName) {
  const container = $('.breadcrumb'); if (!container) return;
  container.replaceChildren();
  const home = document.createElement('a'); home.href = 'dashboard.html'; home.textContent = 'Admin';
  const separator = document.createTextNode(' / ');
  const current = document.createElement('span'); current.textContent = String(pageName ?? '');
  container.append(home, separator, current);
}
