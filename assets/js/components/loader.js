// Reusable page and section skeletons.
export function showPageSkeleton(root = document) {
  const skeleton = root.querySelector('[data-page-skeleton]');
  if (!skeleton) return;
  const parent = skeleton.parentElement;
  if (parent) {
    Array.from(parent.children).forEach((child) => {
      if (child === skeleton) return;
      if (!child.hasAttribute('data-skeleton-prior-hidden')) child.dataset.skeletonPriorHidden = String(child.hidden);
      child.hidden = true;
    });
  }
  skeleton.hidden = false; skeleton.setAttribute('aria-hidden', 'false');
  parent?.setAttribute('aria-busy', 'true');
}
export function hidePageSkeleton(root = document) {
  const skeleton = root.querySelector('[data-page-skeleton]');
  if (!skeleton) return;
  const parent = skeleton.parentElement;
  skeleton.hidden = true; skeleton.setAttribute('aria-hidden', 'true');
  if (parent) {
    Array.from(parent.children).forEach((child) => {
      if (child === skeleton || !child.hasAttribute('data-skeleton-prior-hidden')) return;
      child.hidden = child.dataset.skeletonPriorHidden === 'true';
      delete child.dataset.skeletonPriorHidden;
    });
    parent.removeAttribute('aria-busy');
  }
}
export function showLoader(container, { message = 'Loading…' } = {}) {
  if (!container) return;
  container.setAttribute('aria-busy', 'true');
  const block = document.createElement('div'); block.className = 'skeleton-loader'; block.setAttribute('role', 'status'); block.setAttribute('aria-label', message);
  const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = message; block.append(sr);
  container.replaceChildren(block);
}
export function hideLoader(container) { container?.removeAttribute('aria-busy'); }
export function renderError(container, message = 'Unable to load this section.') {
  if (!container) return;
  container.replaceChildren(); const notice = document.createElement('div'); notice.className = 'load-error'; notice.setAttribute('role', 'alert'); notice.textContent = message; container.append(notice);
}
