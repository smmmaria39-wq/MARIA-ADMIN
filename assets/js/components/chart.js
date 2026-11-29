import { $ } from '../utils/helpers.js';
export function renderBarChart(containerSelector, data = [], maxVal = undefined) {
  const container = $(containerSelector); if (!container) return;
  const values = (Array.isArray(data) ? data : []).map((v) => Number(v)).filter(Number.isFinite);
  const max = Math.max(0, Number(maxVal) || Math.max(0, ...values));
  container.replaceChildren();
  if (!values.length || max <= 0) { const empty = document.createElement('p'); empty.className = 'chart-empty text-muted'; empty.textContent = 'No chart data available'; container.append(empty); return; }
  values.forEach((value, index) => {
    const bar = document.createElement('div'); bar.className = 'chart-bar'; bar.style.height = `${Math.max(0, Math.min(100, (value / max) * 100))}%`; bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `Data ${index + 1}: ${value}`); bar.title = String(value); container.append(bar);
  });
}
