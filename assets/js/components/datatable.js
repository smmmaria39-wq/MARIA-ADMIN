import { $ } from '../utils/helpers.js';
export function renderTable(tbodySelector, data, rowTemplate, { emptyMessage = 'No data found.', colspan = 100 } = {}) {
  const tbody = $(tbodySelector); if (!tbody) return;
  if (!Array.isArray(data) || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${Math.max(1, Number(colspan) || 100)}" class="text-center text-muted"></td></tr>`;
    tbody.querySelector('td').textContent = emptyMessage; return;
  }
  const fragment = document.createDocumentFragment();
  data.forEach((item, index) => {
    const template = rowTemplate(item, index);
    if (typeof template === 'string') { const row = document.createElement('tr'); row.innerHTML = template; fragment.append(row); }
    else if (template instanceof Node) fragment.append(template);
  });
  tbody.replaceChildren(fragment);
}
