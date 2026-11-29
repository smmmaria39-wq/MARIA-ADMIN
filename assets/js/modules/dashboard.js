// ===============================================
// Admin Dashboard Module
// UPDATE:
// 1. Recent Activity loads all available users, orders and payments.
// 2. Recent Activity displays ALL available events, not only 6.
// 3. Events are sorted newest first.
// 4. Latest Orders are sorted newest first.
// 5. Existing dashboard stats, chart and layout preserved.
// ===============================================

import { api } from '../utils/api.js';
import { $, $$ } from '../utils/helpers.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';

let userMap = {};
let serviceMap = {};
let paymentsCache = [];

// ===============================================
// STATUS NORMALIZATION
// ===============================================

const SUCCESS_STATUSES = ['approved', 'completed', 'success', 'successful'];
const FAILED_STATUSES = [
  'rejected',
  'failed',
  'cancelled',
  'canceled',
  'expired',
  'refunded'
];

function normalizeStatus(status) {
  return String(status || '').toLowerCase().trim();
}

const isSuccessfulStatus = (status) =>
  SUCCESS_STATUSES.includes(normalizeStatus(status));

const isFailedStatus = (status) =>
  FAILED_STATUSES.includes(normalizeStatus(status));

const isInFlightStatus = (status) =>
  ['pending', 'processing', 'in progress'].includes(normalizeStatus(status));

function getOrderBadgeClass(status) {
  const s = normalizeStatus(status);

  if (SUCCESS_STATUSES.includes(s)) return 'success';
  if (isFailedStatus(s)) return 'danger';
  if (isInFlightStatus(s)) return 'warning';

  return 'info';
}

// ===============================================
// RESPONSE ARRAY HANDLER
// Supports common API response structures.
// ===============================================

function getArray(response) {
  if (Array.isArray(response)) return response;

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  if (Array.isArray(response?.data?.items)) {
    return response.data.items;
  }

  if (Array.isArray(response?.data?.results)) {
    return response.data.results;
  }

  if (Array.isArray(response?.items)) {
    return response.items;
  }

  if (Array.isArray(response?.results)) {
    return response.results;
  }

  return [];
}

// ===============================================
// DATE SORTING
// Newest events/orders first.
// ===============================================

function getTimestamp(item) {
  const timestamp = new Date(
    item?.createdAt ||
    item?.created_at ||
    item?.date ||
    item?.timestamp ||
    0
  ).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

function sortNewestFirst(items) {
  return [...items].sort((a, b) => getTimestamp(b) - getTimestamp(a));
}

// ===============================================
// RELATIVE TIME
// ===============================================

function timeAgo(ts) {
  const diff = Date.now() - new Date(ts).getTime();

  if (isNaN(diff)) return '';

  const mins = Math.floor(diff / 60000);

  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;

  const hrs = Math.floor(mins / 60);

  if (hrs < 24) return `${hrs}h ago`;

  const days = Math.floor(hrs / 24);

  return `${days}d ago`;
}

// ===============================================
// DASHBOARD INITIALIZATION
// ===============================================

export default async function initDashboard() {
  try {
    // Fetch all required dashboard data.
    // Users, orders and payments are fetched directly
    // instead of relying on limited recent dashboard data.

    const [
      statsRes,
      usersRes,
      servicesRes,
      paymentsRes,
      ordersRes
    ] = await Promise.all([
      api.getDashboardStats(),
      api.getUsers().catch(() => ({ data: [] })),
      api.getServices().catch(() => ({ data: [] })),
      api.getPayments().catch(() => ({ data: [] })),
      api.getOrders().catch(() => ({ data: [] }))
    ]);

    const stats = statsRes.data || {};

    const users = getArray(usersRes);
    const services = getArray(servicesRes);
    const payments = getArray(paymentsRes);
    const orders = getArray(ordersRes);

    // ===============================================
    // USER LOOKUP
    // ===============================================

    userMap = {};

    users.forEach(user => {
      userMap[user.id] =
        user.username ||
        user.email ||
        'Unknown User';
    });

    // ===============================================
    // SERVICE LOOKUP
    // ===============================================

    serviceMap = {};

    services.forEach(service => {
      serviceMap[service.id] =
        service.name ||
        service.serviceName ||
        service.title ||
        'Unknown Service';
    });

    // ===============================================
    // 1. STAT CARDS
    // Existing layout and order preserved.
    // ===============================================

    const statCards = $$('.stat-card');

    if (statCards.length >= 6) {
      const totalRevenue = payments
        .filter(p => isSuccessfulStatus(p.status))
        .reduce(
          (sum, p) => sum + parseFloat(p.amount || 0),
          0
        );

      statCards[0].querySelector('.stat-card__value').textContent =
        formatCurrency(totalRevenue);

      statCards[1].querySelector('.stat-card__value').textContent =
        (stats.totalUsers || 0).toLocaleString();

      statCards[2].querySelector('.stat-card__value').textContent =
        (stats.totalOrders || 0).toLocaleString();

      statCards[3].querySelector('.stat-card__value').textContent =
        stats.pendingOrders || 0;

      statCards[4].querySelector('.stat-card__value').textContent =
        stats.activeSuppliers || 0;

      statCards[5].querySelector('.stat-card__value').textContent =
        stats.openTickets || 0;
    }

    // ===============================================
    // 2. REVENUE CHART
    // Existing chart behavior preserved.
    // ===============================================

    paymentsCache = payments;

    renderRevenueChart(30);

    const rangeDropdown = $('.chart-card .card__dropdown');

    if (rangeDropdown) {
      rangeDropdown.addEventListener('change', () => {
        const days = rangeDropdown.value.includes('7') ? 7 : 30;

        renderRevenueChart(days);
      });
    }

    // ===============================================
    // 3. RECENT ACTIVITY
    // Now uses ALL fetched payments, orders and users.
    // ===============================================

    renderRecentActivity(payments, orders, users);

    // ===============================================
    // 4. LATEST ORDERS
    // Now uses the full orders endpoint and sorts
    // newest first.
    // ===============================================

    renderLatestOrders(orders);

  } catch (error) {
    console.error('Failed to load dashboard data:', error);
  }
}

// ===============================================
// REVENUE OVERVIEW CHART
// ===============================================

function buildDailyRevenue(payments, days) {
  const dayKeys = [];
  const dayMap = {};
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i
    );

    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

    dayMap[key] = {
      label: d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      }),
      total: 0
    };

    dayKeys.push(key);
  }

  payments.forEach(p => {
    if (!isSuccessfulStatus(p.status)) return;

    const d = new Date(p.createdAt);

    if (isNaN(d.getTime())) return;

    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

    if (dayMap[key]) {
      dayMap[key].total += parseFloat(p.amount || 0);
    }
  });

  return dayKeys.map(k => ({
    label: dayMap[k].label,
    total: dayMap[k].total
  }));
}

function renderRevenueChart(days) {
  const container = $('#chart-revenue');

  if (!container) return;

  const data = buildDailyRevenue(paymentsCache, days);
  const maxVal = Math.max(...data.map(d => d.total), 0);

  if (maxVal === 0) {
    container.innerHTML = `
      <p class="text-center text-muted" style="width: 100%; align-self: center;">
        No revenue recorded in the last ${days} days.
      </p>
    `;
    return;
  }

  container.innerHTML = data.map(d => `
    <div class="chart-bar"
         style="height: ${d.total > 0 ? Math.max((d.total / maxVal) * 100, 3) : 1}%; ${d.total === 0 ? 'opacity: 0.25;' : ''}"
         title="${d.label}: ${formatCurrency(d.total)}"></div>
  `).join('');
}

// ===============================================
// RECENT ACTIVITY FEED
// Displays all available events.
// ===============================================

function renderRecentActivity(payments, orders, users) {
  const list = $('.recent-activity-card .notification-list');

  if (!list) return;

  const events = [];

  // ===============================================
  // PAYMENT / DEPOSIT EVENTS
  // Include successful, pending, failed and other
  // payment statuses.
  // ===============================================

  payments.forEach(p => {
    const name = userMap[p.userId] || 'Unknown User';
    const amount = formatCurrency(p.amount || 0);
    const method = p.method || 'wallet';
    const status = normalizeStatus(p.status);

    let icon = 'info';
    let symbol = '$';
    let description = `made a deposit of <strong>${amount}</strong> via ${method}`;

    if (isSuccessfulStatus(status)) {
      icon = 'success';
      symbol = '$';
      description = `completed a deposit of <strong>${amount}</strong> via ${method}`;
    } else if (status === 'pending') {
      icon = 'warning';
      symbol = '!';
      description = `requested a deposit of <strong>${amount}</strong> via ${method} (pending)`;
    } else if (isFailedStatus(status)) {
      icon = 'danger';
      symbol = '!';
      description = `had a deposit of <strong>${amount}</strong> via ${method} (${status})`;
    } else if (status) {
      description = `had a deposit of <strong>${amount}</strong> via ${method} (${status})`;
    }

    events.push({
      ts: p.createdAt,
      icon,
      symbol,
      html: `<p><strong>${name}</strong> ${description}.</p>`
    });
  });

  // ===============================================
  // ORDER EVENTS
  // Include every order returned by the orders API.
  // ===============================================

  orders.forEach(order => {
    const name = userMap[order.userId] || 'Unknown User';

    const service =
      serviceMap[order.serviceId] ||
      order.serviceName ||
      'Unknown Service';

    events.push({
      ts: order.createdAt,
      icon: 'info',
      symbol: 'O',
      html: `
        <p>
          New order
          <strong>#${String(order.id || '').substring(0, 8)}</strong>
          by <strong>${name}</strong> —
          ${service}
          (${formatCurrency(order.charge || 0)}).
        </p>
      `
    });
  });

  // ===============================================
  // NEW USER EVENTS
  // Include every user returned by the users API.
  // ===============================================

  users.forEach(user => {
    const name =
      user.username ||
      user.email ||
      'Unknown User';

    events.push({
      ts: user.createdAt,
      icon: 'info',
      symbol: 'U',
      html: `<p>New user registered: <strong>${name}</strong>.</p>`
    });
  });

  // ===============================================
  // SORT ALL ACTIVITY NEWEST FIRST
  // No six-event limit.
  // ===============================================

  const latest = sortNewestFirst(events);

  if (latest.length === 0) {
    list.innerHTML = `
      <li class="notification-item">
        <div class="notification__icon notification__icon--info">i</div>
        <div class="notification__content">
          <p>No recent activity.</p>
          <span class="notification__time">Just now</span>
        </div>
      </li>
    `;

    return;
  }

  // Display every available event.
  list.innerHTML = latest.map(ev => `
    <li class="notification-item">
      <div class="notification__icon notification__icon--${ev.icon}">
        ${ev.symbol}
      </div>

      <div class="notification__content">
        ${ev.html}
        <span class="notification__time">${timeAgo(ev.ts)}</span>
      </div>
    </li>
  `).join('');
}

// ===============================================
// LATEST ORDERS TABLE
// Newest orders always appear first.
// Preserves existing table structure.
// ===============================================

function renderLatestOrders(allOrders) {
  const tbody = $('.table-card tbody');

  if (!tbody) return;

  // Sort the complete orders list by creation time.
  const orders = sortNewestFirst(allOrders);

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center">
          No recent orders found.
        </td>
      </tr>
    `;

    return;
  }

  // Keep the dashboard table compact.
  // Display the 5 newest orders.
  const latestOrders = orders.slice(0, 5);

  tbody.innerHTML = latestOrders.map(order => {
    const userName =
      userMap[order.userId] ||
      'Unknown User';

    const serviceName =
      serviceMap[order.serviceId] ||
      order.serviceName ||
      'Unknown Service';

    const badge = getOrderBadgeClass(order.status);

    return `
      <tr>
        <td>#${String(order.id || '').substring(0, 8)}</td>
        <td>${userName}</td>
        <td>${serviceName}</td>
        <td>${formatCurrency(order.charge || 0)}</td>
        <td>
          <span class="badge badge--${badge}">
            ${normalizeStatus(order.status) || 'unknown'}
          </span>
        </td>
        <td>${formatDate(order.createdAt)}</td>
      </tr>
    `;
  }).join('');
}
