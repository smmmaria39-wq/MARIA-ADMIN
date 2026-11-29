let toastContainer;
const allowedTypes = new Set(['success', 'error', 'warning', 'info']);
let activeCount = 0;
export function initToasts() {
  toastContainer = document.querySelector('.toast-container');
  if (!toastContainer) { toastContainer = document.createElement('div'); toastContainer.className = 'toast-container'; toastContainer.setAttribute('aria-live', 'polite'); toastContainer.setAttribute('aria-atomic', 'false'); document.body.append(toastContainer); }
  return toastContainer;
}
export function showToast(message, type = 'info', duration = 3500) {
  if (!toastContainer || !document.body.contains(toastContainer)) initToasts();
  const toast = document.createElement('div');
  toast.className = `toast ${allowedTypes.has(type) ? type : 'info'}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  const text = document.createElement('span'); text.textContent = String(message ?? '');
  const close = document.createElement('button'); close.type = 'button'; close.className = 'toast__close'; close.setAttribute('aria-label', 'Dismiss notification'); close.textContent = '×';
  close.addEventListener('click', () => removeToast(toast));
  toast.append(text, close); toastContainer.append(toast); activeCount++;
  const timer = setTimeout(() => removeToast(toast), Math.max(1200, duration));
  toast.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });
  return toast;
}
function removeToast(toast) { if (!toast?.isConnected) return; toast.remove(); activeCount = Math.max(0, activeCount - 1); }
