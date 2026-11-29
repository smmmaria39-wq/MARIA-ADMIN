// Shared DOM and safety helpers.
export const $ = (selector, scope = document) => scope?.querySelector?.(selector) ?? null;
export const $$ = (selector, scope = document) => Array.from(scope?.querySelectorAll?.(selector) ?? []);

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export function on(element, eventName, selector, handler, options) {
  if (!element || typeof handler !== 'function') return () => {};
  const listener = (event) => {
    const target = event.target?.closest?.(selector);
    if (target && element.contains(target)) handler.call(target, event, target);
  };
  element.addEventListener(eventName, listener, options);
  return () => element.removeEventListener(eventName, listener, options);
}

export function debounce(fn, wait = 250) {
  let timer;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function throttle(fn, wait = 250) {
  let last = 0;
  return function throttled(...args) {
    const now = Date.now();
    if (now - last < wait) return;
    last = now;
    return fn.apply(this, args);
  };
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(String(text ?? ''));
      return true;
    }
    const input = document.createElement('textarea');
    input.value = String(text ?? '');
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.append(input);
    input.select();
    const success = document.execCommand('copy');
    input.remove();
    return success;
  } catch (error) {
    console.warn('Clipboard copy failed:', error);
    return false;
  }
}

export function setDisabled(element, disabled, busyLabel = 'Working…') {
  if (!element) return;
  if (disabled) {
    if (!element.dataset.originalLabel) element.dataset.originalLabel = element.textContent;
    element.disabled = true;
    element.setAttribute('aria-busy', 'true');
    if (busyLabel) element.textContent = busyLabel;
  } else {
    element.disabled = false;
    element.removeAttribute('aria-busy');
    if (element.dataset.originalLabel) {
      element.textContent = element.dataset.originalLabel;
      delete element.dataset.originalLabel;
    }
  }
}

export function safeUrl(value, { allowRelative = false } = {}) {
  try {
    const url = new URL(String(value ?? ''), window.location.origin);
    if (['http:', 'https:'].includes(url.protocol)) return url.href;
    if (allowRelative && url.origin === window.location.origin) return url.pathname + url.search + url.hash;
  } catch (_) { /* invalid URL */ }
  return '';
}
