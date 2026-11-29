import { $ } from '../utils/helpers.js';
export function renderPagination(selector, currentPage, totalPages, onClick) {
  const container = $(selector); if (!container) return;
  const current = Math.max(1, Math.min(Number(currentPage) || 1, Number(totalPages) || 1));
  const total = Math.max(1, Number(totalPages) || 1);
  container.replaceChildren();
  const make = (label, page, disabled = false, active = false) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = `btn ${active ? 'btn--primary' : 'btn--outline'} btn--sm`; button.textContent = label; button.disabled = disabled; if (active) button.setAttribute('aria-current', 'page'); button.addEventListener('click', () => onClick?.(page)); return button;
  };
  container.append(make('Prev', current - 1, current <= 1));
  const start = Math.max(1, current - 2), end = Math.min(total, current + 2);
  if (start > 1) { container.append(make('1', 1)); if (start > 2) { const ellipsis = document.createElement('span'); ellipsis.textContent = '…'; container.append(ellipsis); } }
  for (let page = start; page <= end; page++) container.append(make(String(page), page, false, page === current));
  if (end < total) { if (end < total - 1) { const ellipsis = document.createElement('span'); ellipsis.textContent = '…'; container.append(ellipsis); } container.append(make(String(total), total)); }
  container.append(make('Next', current + 1, current >= total));
}
