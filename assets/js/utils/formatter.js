const DEFAULT_CURRENCY = 'USD';
export function formatCurrency(value, currency = DEFAULT_CURRENCY) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount); }
  catch (_) { return `${currency} ${amount.toFixed(2)}`; }
}
export function formatNumber(value, options = {}) {
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat(undefined, options).format(n) : '—';
}
export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: options.time === false ? undefined : 'short' }).format(date);
}
export function formatRelativeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return rtf.format(seconds, 'second');
}
export function formatStatus(status) {
  const value = String(status ?? 'unknown').trim().replace(/[_-]+/g, ' ');
  return value ? value.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Unknown';
}
export function normalizeStatus(status) { return String(status ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_'); }
