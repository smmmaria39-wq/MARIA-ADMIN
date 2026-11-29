// Central API client for SMMMARIA Admin. Backend remains the source of truth.
import { API_BASE_URL, TOKEN_KEY, REQUEST_TIMEOUT_MS } from './constants.js';

const encode = (value) => encodeURIComponent(String(value ?? ''));
let authRedirectPending = false;

export class ApiError extends Error {
  constructor(message, { status = 0, endpoint = '', payload = null } = {}) {
    super(message || 'Request failed');
    this.name = 'ApiError'; this.status = status; this.endpoint = endpoint; this.payload = payload;
  }
}

async function request(endpoint, method = 'GET', body = undefined, options = {}) {
  const token = (() => { try { return localStorage.getItem(TOKEN_KEY); } catch (_) { return null; } })();
  const headers = new Headers(options.headers || {});
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/json');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout || REQUEST_TIMEOUT_MS);
  if (options.signal) options.signal.addEventListener('abort', () => controller.abort(), { once: true });
  const config = { method, headers, signal: controller.signal, cache: options.cache || 'no-store' };
  if (body !== undefined) config.body = body instanceof FormData ? body : JSON.stringify(body);
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    const raw = await response.text();
    let payload = null;
    if (raw) { try { payload = JSON.parse(raw); } catch (_) { payload = { message: raw }; } }
    if (!response.ok) {
      const message = payload?.message || payload?.error || `Request failed (${response.status})`;
      if (response.status === 401 && token && !authRedirectPending && !/\/auth\/login$/.test(endpoint)) {
        authRedirectPending = true;
        try { localStorage.removeItem(TOKEN_KEY); } catch (_) {}
        if (!['login.html', ''].includes(location.pathname.split('/').pop())) location.replace('login.html?expired=1');
      }
      throw new ApiError(message, { status: response.status, endpoint, payload });
    }
    return payload ?? {};
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const message = error?.name === 'AbortError' ? 'Request timed out. Please try again.' : (error?.message || 'Network error. Check your connection.');
    throw new ApiError(message, { endpoint, payload: null });
  } finally { clearTimeout(timeout); }
}

export const api = {
  request,
  // Auth / profile
  login: (identifier, password) => request('/auth/login', 'POST', { identifier, password }),
  getMe: () => request('/auth/me'),
  updateProfile: (data) => request('/users/profile', 'PUT', data),
  generateApiKey: () => request('/users/apikey', 'POST'),
  // Dashboard
  getDashboardStats: () => request('/admin/dashboard'),
  // Users
  getUsers: () => request('/users'),
  updateUserStatus: (userId, status) => request(`/users/${encode(userId)}/status`, 'PUT', { status }),
  // Orders
  getOrders: () => request('/orders'),
  getOrderDetails: (id) => request(`/orders/${encode(id)}`),
  // Services and categories
  getServices: () => request('/services'),
  getCategories: (params = {}) => request(`/services/categories${params.withCounts === false ? '' : '?withCounts=true'}`),
  updateService: (id, data) => request(`/services/${encode(id)}`, 'PUT', data),
  bulkUpdateServices: (updates) => request('/services/bulk-update', 'PUT', { updates }),
  deleteService: (id) => request(`/services/${encode(id)}`, 'DELETE'),
  updateCategory: (id, data) => request(`/services/categories/${encode(id)}`, 'PUT', data),
  deleteCategory: (id) => request(`/services/categories/${encode(id)}`, 'DELETE'),
  // Suppliers
  getSuppliers: () => request('/suppliers'),
  addSupplier: (data) => request('/suppliers', 'POST', data),
  syncSupplierServices: (supplierId, options = {}) => request(`/suppliers/${encode(supplierId)}/sync`, 'POST', options),
  checkSupplierBalance: (supplierId) => request(`/suppliers/${encode(supplierId)}/balance`),
  deleteSupplier: (supplierId) => request(`/suppliers/${encode(supplierId)}`, 'DELETE'),
  getSupplierCategories: (supplierId) => request(`/suppliers/${encode(supplierId)}/categories`),
  // Payments and user wallets. Wallet adjustments intentionally remain available to admins.
  getPayments: () => request('/payments'),
  approvePayment: (id) => request(`/payments/${encode(id)}/approve`, 'PUT'),
  rejectPayment: (id, reason = undefined) => request(`/payments/${encode(id)}/reject`, 'PUT', reason ? { reason } : undefined),
  getPaymentStatus: (id) => request(`/payments/${encode(id)}/status`),
  getWallets: () => request('/wallet'),
  adjustWallet: (userId, amount, action, note) => request('/wallet/adjust', 'POST', { userId, amount, action, note }),
  // Child panels
  getChildPanels: () => request('/child-panel/all'),
  adminCreateChildPanel: (data) => request('/child-panel/admin-create', 'POST', data),
  getChildPanelDetails: (id) => request(`/child-panel/${encode(id)}`),
  updateChildPanelStatus: (id, status) => request(`/child-panel/${encode(id)}/status`, 'PUT', { status }),
  fundChildPanelWallet: (id, amount, description) => request(`/child-panel/${encode(id)}/fund`, 'POST', { amount, description }),
  deductChildPanelWallet: (id, amount, description) => request(`/child-panel/${encode(id)}/deduct`, 'POST', { amount, description }),
  setChildPanelBalance: (id, amount, reason) => request(`/child-panel/${encode(id)}/balance`, 'PUT', { amount, reason }),
  getChildPanelTransactions: (id) => request(`/child-panel/${encode(id)}/transactions`),
  bulkFundChildPanelWallets: (panelIds, amount, description) => request('/child-panel/bulk-fund', 'POST', { panelIds, amount, description }),
  // Announcements
  getAnnouncements: () => request('/announcements'),
  createAnnouncement: (data) => request('/announcements', 'POST', data),
  deleteAnnouncement: (id) => request(`/announcements/${encode(id)}`, 'DELETE'),
  // Admin tickets
  getAdminTicketStats: () => request('/tickets/admin/stats'),
  getAdminTickets: (params = '') => request(`/tickets/admin${params ? (params.startsWith('?') ? params : `?${params}`) : ''}`),
  getAdminTicketById: (id) => request(`/tickets/admin/${encode(id)}`),
  replyAsAdmin: (id, message) => request(`/tickets/admin/${encode(id)}/reply`, 'POST', { message }),
  updateTicketStatus: (id, status) => request(`/tickets/admin/${encode(id)}/status`, 'PATCH', { status }),
  updateTicketPriority: (id, priority) => request(`/tickets/admin/${encode(id)}/priority`, 'PATCH', { priority }),
  reopenTicket: (id) => request(`/tickets/admin/${encode(id)}/reopen`, 'PATCH'),
  // Account inventory
  getAdminAccountStats: () => request('/admin/accounts'),
  getAdminAccounts: () => request('/admin/accounts/all'),
  getAdminAccountCategories: () => request('/admin/accounts/categories'),
  getAccountDetails: (id) => request(`/admin/accounts/${encode(id)}`),
  createAdminAccount: (data) => request('/admin/accounts', 'POST', data),
  updateAdminAccount: (id, data) => request(`/admin/accounts/${encode(id)}`, 'PATCH', data),
  deleteAdminAccount: (id) => request(`/admin/accounts/${encode(id)}`, 'DELETE'),
  disableAdminAccount: (id) => request(`/admin/accounts/${encode(id)}/disable`, 'POST'),
  markAdminAccountSold: (id) => request(`/admin/accounts/${encode(id)}/mark-sold`, 'POST'),
  importAdminAccounts: (accounts) => request('/admin/accounts/import', 'POST', { accounts }),
  createAdminCategory: (data) => request('/admin/accounts/categories', 'POST', data),
  updateAdminCategory: (id, data) => request(`/admin/accounts/categories/${encode(id)}`, 'PATCH', data),
  // Admin live chat
  getPrivateChatUsers: () => request('/admin/chat/private'),
  getAdminPrivateChat: (userId) => request(`/admin/chat/private/${encode(userId)}`),
  adminSendPrivateMessage: (userId, payload) => request(`/admin/chat/private/${encode(userId)}`, 'POST', payload),
  adminMarkPrivateRead: (userId) => request(`/admin/chat/private/${encode(userId)}/read`, 'PUT'),
  getAdminPublicChat: () => request('/admin/chat/public'),
  adminDeletePublicMessage: (messageId) => request(`/admin/chat/public/${encode(messageId)}`, 'DELETE'),
};
