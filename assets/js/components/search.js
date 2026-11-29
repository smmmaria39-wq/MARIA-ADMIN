import { $, debounce } from '../utils/helpers.js';
export function initSearch(inputSelector, tableSelector, { fields = null, onSearch = null, delay = 250 } = {}) {
  const input = $(inputSelector), table = $(tableSelector); if (!input) return;
  const filter = debounce((term) => {
    if (typeof onSearch === 'function') { onSearch(term); return; }
    if (!table) return;
    table.querySelectorAll('tbody tr').forEach((row) => {
      const text = fields ? fields.map((selector) => row.querySelector(selector)?.textContent || '').join(' ') : row.textContent;
      row.hidden = !text.toLowerCase().includes(term);
    });
  }, delay);
  input.addEventListener('input', () => filter(input.value.trim().toLowerCase()));
  return { clear: () => { input.value = ''; filter(''); } };
}
