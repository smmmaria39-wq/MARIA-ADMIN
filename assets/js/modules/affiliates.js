import { showToast } from '../components/toast.js';
export default async function initAffiliates() {
  // No affiliate/referral endpoints exist in the provided backend. Keep the UI explicit
  // about this instead of showing static or fabricated affiliate numbers.
  const content = document.querySelector('.content-area');
  const target = content?.querySelector('[data-affiliate-notice]') || content?.querySelector('.page-header');
  if (!target) return;
  const notice = document.createElement('div'); notice.className = 'card'; notice.setAttribute('role', 'status');
  notice.textContent = 'Affiliate management is not connected: the current backend does not provide affiliate/referral endpoints.';
  target.insertAdjacentElement('afterend', notice);
  showToast('Affiliate functionality requires backend endpoints.', 'warning', 4500);
}
