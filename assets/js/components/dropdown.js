export function initDropdowns() {
  document.addEventListener('click', (event) => {
    const clickedToggle = event.target.closest('[data-dropdown-toggle]');
    document.querySelectorAll('[data-dropdown-toggle]').forEach((toggle) => {
      const menu = document.getElementById(toggle.dataset.dropdownToggle);
      const shouldOpen = toggle === clickedToggle && menu && !menu.classList.contains('active');
      menu?.classList.toggle('active', Boolean(shouldOpen));
      toggle.setAttribute('aria-expanded', String(Boolean(shouldOpen)));
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') document.querySelectorAll('[data-dropdown-toggle]').forEach((toggle) => {
      const menu = document.getElementById(toggle.dataset.dropdownToggle);
      menu?.classList.remove('active'); toggle.setAttribute('aria-expanded', 'false');
    });
  });
}
