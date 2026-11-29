export function initFooter() {
  const text = document.querySelector('.footer__text');
  if (text) text.textContent = `© ${new Date().getFullYear()} SMMMARIA Admin Panel. All rights reserved.`;
}
