import { $, $$, on } from '../utils/helpers.js';

export function initModals() {
  const body = document.body;
  const open = (modal) => {
    if (!modal) return;
    modal.classList.add('active'); modal.setAttribute('aria-hidden', 'false');
    body.classList.add('modal-open');
    const focusable = modal.querySelector('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]');
    focusable?.focus({ preventScroll: true });
  };
  const close = (modal) => {
    if (!modal) return;
    modal.classList.remove('active'); modal.setAttribute('aria-hidden', 'true');
    if (!$$('.modal-overlay.active').length) body.classList.remove('modal-open');
  };
  on(body, 'click', '[data-modal-target]', (event) => {
    const selector = event.target.closest('[data-modal-target]')?.getAttribute('data-modal-target');
    if (selector) open($(selector));
  });
  on(body, 'click', '.modal-overlay', (event) => {
    const modal = event.target.closest('.modal-overlay');
    if (modal && (event.target === modal || event.target.closest('[data-modal-close]'))) close(modal);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') $$('.modal-overlay.active').forEach(close);
  });
  // Handles older pages with explicit close buttons/classes.
  on(body, 'click', '[data-modal-close]', (event) => close(event.target.closest('.modal-overlay'));
  return { open, close };
}
