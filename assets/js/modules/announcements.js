import { api } from '../utils/api.js';
import { $, escapeHTML } from '../utils/helpers.js';
import { showToast } from '../components/toast.js';
export default async function initAnnouncements() {
  const tbody = $('.datatable tbody'), form = $('#announcement-form'); if (!tbody) return;
  async function load() {
    tbody.innerHTML = '<tr><td colspan="4">Loading announcements…</td></tr>';
    try {
      const response = await api.getAnnouncements(); const list = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []);
      if (!list.length) { tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No announcements posted yet.</td></tr>'; return; }
      tbody.innerHTML = list.map((item) => {
        const message = String(item.message || ''), date = item.createdAt ? new Date(item.createdAt) : null;
        const displayDate = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
        return `<tr><td>${escapeHTML(item.title || '')}</td><td>${escapeHTML(message.slice(0, 50))}${message.length > 50 ? '…' : ''}</td><td>${escapeHTML(displayDate)}</td><td><button type="button" class="btn btn--danger btn--sm" data-delete-announcement="${escapeHTML(item.id)}">Delete</button></td></tr>`;
      }).join('');
      tbody.querySelectorAll('[data-delete-announcement]').forEach((button) => button.addEventListener('click', () => remove(button.dataset.deleteAnnouncement, button)));
    } catch (error) { tbody.innerHTML = `<tr><td colspan="4" class="text-center text-danger">${escapeHTML(error.message || 'Failed to load announcements.')}</td></tr>`; }
  }
  async function remove(id, button) {
    if (!confirm('Delete this announcement?')) return;
    button.disabled = true;
    try { await api.deleteAnnouncement(id); showToast('Announcement deleted.', 'success'); await load(); }
    catch (error) { showToast(error.message, 'error'); button.disabled = false; }
  }
  await load();
  form?.addEventListener('submit', async (event) => {
    event.preventDefault(); const title = $('#announcement-title')?.value.trim(), message = $('#announcement-message')?.value.trim();
    if (!title || !message) { showToast('Enter both a title and message.', 'warning'); return; }
    const submit = form.querySelector('[type="submit"]'); if (submit) submit.disabled = true;
    try { await api.createAnnouncement({ title, message }); showToast('Announcement posted.', 'success'); form.reset(); await load(); }
    catch (error) { showToast(error.message || 'Failed to post announcement.', 'error'); }
    finally { if (submit) submit.disabled = false; }
  });
  window.deleteAnnouncement = remove;
}
