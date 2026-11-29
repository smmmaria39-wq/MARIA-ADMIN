// ===============================================
// Admin Dashboard Module
//
// Updates:
// 1. Revenue chart uses real settled deposits.
// 2. Recent Activity includes deposits, orders and registrations.
// 3. Recent Activity only includes events from the last 7 days.
// 4. Recent Activity is limited to 7 events.
// 5. Recent Activity is sorted newest first.
// 6. Latest Orders are sorted newest first.
// 7. Latest Orders displays the 5 newest available orders.
// 8. Usernames and service names are displayed instead of IDs.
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

const SUCCESS_STATUSES = [
  'approved',
  'completed',
  'success',
  'successful'
];

const FAILED_STATUSES = [
  'rejected',
  'failed',
  'cancelled',
  'canceled',
  'expired',
  'refunded'
];

const IN_FLIGHT_STATUSES = [
  'pending',
  'processing',
  'in progress'
];

function normalizeStatus(status) {
  return String(status || '').toLowerCase().trim();
}

const isSuccessfulStatus = status =>
  SUCCESS_STATUSES.includes(normalizeStatus(status));

const isFailedStatus = status =>
  FAILED_STATUSES.includes(normalizeStatus(status));

const isInFlightStatus = status =>
  IN_FLIGHT_STATUSES.includes(normalizeStatus(status));

function getOrderBadgeClass(status) {
  const normalized = normalizeStatus(status);

  if (isSuccessfulStatus(normalized)) return 'success';
  if (isFailedStatus(normalized)) return 'danger';
  if (isInFlightStatus(normalized)) return 'warning';

  return 'info';
}

// ===============================================
// DATE HELPERS
// ===============================================

function getTimestamp(value) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

function timeAgo(value) {
  const timestamp = getTimestamp(value);

  if (!timestamp) return 'Unknown time';

  const diff = Date.now() - timestamp;

  if (diff < 0) return 'Just now';

  const mins = Math.floor(diff / 60000);

  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;

  const hrs = Math.floor(mins / 60);

  if (hrs < 24) return `${hrs}h ago`;

  const days = Math.floor(hrs / 24);

  return `${days}d ago`;
}

// ===============================================
// INITIALIZE DASHBOARD
// ===============================================

export default async function initDashboard() {
  try {
    const [
      statsRes,
      usersRes,
      servicesRes,
      paymentsRes
    ] = await Promise.all([
      api.getDashboardStats(),

      api.getUsers().catch(() => ({
        data: []
      })),

      api.getServices().catch(() => ({
        data: []
      })),

      api.getPayments().catch(() => ({
        data: []
      }))
    ]);

    const stats = statsRes?.data || {};

    const users = Array.isArray(usersRes?.data)
      ? usersRes.data
      : [];

    const services = Array.isArray(servicesRes?.data)
      ? servicesRes.data
      : [];

    const payments = Array.isArray(paymentsRes?.data)
      ? paymentsRes.data
      : [];

    // ===========================================
    // USER LOOKUP
    // ===========================================

    userMap = {};

    users.forEach(user => {
      const userId = user.id || user._id;

      if (userId) {
        userMap[userId] =
          user.username ||
          user.email ||
          'Unknown User';
      }
    });

    // ===========================================
    // SERVICE LOOKUP
    // ===========================================

    serviceMap = {};

    services.forEach(service => {
      const serviceId = service.id || service._id;

      if (serviceId) {
        serviceMap[serviceId] =
          service.name ||
          service.serviceName ||
          service.title ||
          'Unknown Service';
      }
    });

    // ===========================================
    // 1. STAT CARDS
    // ===========================================

    const statCards = $$('.stat-card');

    if (statCards.length >= 6) {
      const totalRevenue = payments
        .filter(payment =>
          isSuccessfulStatus(payment.status)
        )
        .reduce((sum, payment) => {
          return sum + Number(payment.amount || 0);
        }, 0);

      const values = [
        formatCurrency(totalRevenue),
        (stats.totalUsers || 0).toLocaleString(),
        (stats.totalOrders || 0).toLocaleString(),
        stats.pendingOrders || 0,
        stats.activeSuppliers || 0,
        stats.openTickets || 0
      ];

      values.forEach((value, index) => {
        const element = statCards[index]
          ?.querySelector('.stat-card__value');

        if (element) {
          element.textContent = value;
        }
      });
    }

    // ===========================================
    // 2. REVENUE CHART
    // ===========================================

    paymentsCache = payments;

    renderRevenueChart(30);

    const rangeDropdown = $('.chart-card .card__dropdown');

    if (rangeDropdown) {
      rangeDropdown.addEventListener('change', () => {
        const days = rangeDropdown.value.includes('7')
          ? 7
          : 30;

        renderRevenueChart(days);
      });
    }

    // ===========================================
    // 3. RECENT ACTIVITY
    // Only last 7 days, maximum 7 events
    // ===========================================

    renderRecentActivity(payments, stats);

    // ===========================================
    // 4. LATEST ORDERS
    // Newest orders first
    // ===========================================

    renderLatestOrders(stats);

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
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i
    );

    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

    dayMap[key] = {
      label: date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      }),
      total: 0
    };

    dayKeys.push(key);
  }

  payments.forEach(payment => {
    if (!isSuccessfulStatus(payment.status)) {
      return;
    }

    const timestamp = getTimestamp(payment.createdAt);

    if (!timestamp) {
      return;
    }

    const date = new Date(timestamp);

    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

    if (dayMap[key]) {
      dayMap[key].total += Number(payment.amount || 0);
    }
  });

  return dayKeys.map(key => ({
    label: dayMap[key].label,
    total: dayMap[key].total
  }));
}

function renderRevenueChart(days) {
  const container = $('#chart-revenue');

  if (!container) return;

  const data = buildDailyRevenue(paymentsCache, days);

  const maxVal = Math.max(
    ...data.map(item => item.total),
    0
  );

  if (maxVal === 0) {
    container.innerHTML = `
      <p
        class="text-center text-muted"
        style="width:100%;align-self:center;">

        No revenue recorded in the last ${days} days.

      </p>
    `;

    return;
  }

  container.innerHTML = data.map(item => `
    <div
      class="chart-bar"
      style="
        height: ${
          item.total > 0
            ? Math.max((item.total / maxVal) * 100, 3)
            : 1
        }%;
        ${item.total === 0 ? 'opacity:0.25;' : ''}
      "
      title="${item.label}: ${formatCurrency(item.total)}">

    </div>
  `).join('');
}

// ===============================================
// RECENT ACTIVITY
//
// Rules:
// - Only events from the previous 7 days.
// - Maximum 7 events.
// - Newest activity first.
// - Deposits, orders and registrations.
// ===============================================

function renderRecentActivity(payments, stats) {
  const list = $('.recent-activity-card .notification-list');

  if (!list) return;

  const events = [];

  const now = Date.now();

  const sevenDaysAgo =
    now - (7 * 24 * 60 * 60 * 1000);

  // ===========================================
  // DEPOSIT ACTIVITIES
  // ===========================================

  payments.forEach(payment => {
    const timestamp = getTimestamp(payment.createdAt);

    // Ignore invalid timestamps
    if (!timestamp) return;

    // Ignore activities older than 7 days
    if (timestamp < sevenDaysAgo) return;

    // Ignore future timestamps
    if (timestamp > now) return;

    const name =
      userMap[payment.userId] ||
      userMap[payment.user?._id] ||
      payment.username ||
      'Unknown User';

    const amount = formatCurrency(
      payment.amount || 0
    );

    const method = payment.method || 'wallet';

    const status = normalizeStatus(payment.status);

    // Successful deposits
    if (isSuccessfulStatus(status)) {
      events.push({
        ts: timestamp,
        icon: 'success',
        symbol: '$',

        html: `
          <p>
            <strong>${name}</strong>
            completed a deposit of
            <strong>${amount}</strong>
            via ${method}.
          </p>
        `
      });

    // Pending deposits
    } else if (status === 'pending') {
      events.push({
        ts: timestamp,
        icon: 'warning',
        symbol: '!',

        html: `
          <p>
            <strong>${name}</strong>
            requested a deposit of
            <strong>${amount}</strong>
            via ${method} (pending).
          </p>
        `
      });
    }
  });

  // ===========================================
  // ORDER ACTIVITIES
  // ===========================================

  const recentOrders = Array.isArray(stats.recentOrders)
    ? stats.recentOrders
    : [];

  recentOrders.forEach(order => {
    const timestamp = getTimestamp(order.createdAt);

    if (!timestamp) return;
    if (timestamp < sevenDaysAgo) return;
    if (timestamp > now) return;

    const orderUserId =
      order.userId ||
      order.user?._id ||
      order.user?.id;

    const orderServiceId =
      order.serviceId ||
      order.service?._id ||
      order.service?.id;

    const name =
      userMap[orderUserId] ||
      order.username ||
      order.user?.username ||
      'Unknown User';

    const service =
      serviceMap[orderServiceId] ||
      order.serviceName ||
      order.service?.name ||
      'Unknown Service';

    events.push({
      ts: timestamp,
      icon: 'info',
      symbol: 'O',

      html: `
        <p>
          New order
          <strong>#${String(order.id || order._id || '').substring(0, 8)}</strong>
          by <strong>${name}</strong>
          &mdash; ${service}
          (${formatCurrency(order.charge || 0)}).
        </p>
      `
    });
  });

  // ===========================================
  // NEW USER REGISTRATIONS
  // ===========================================

  const recentUsers = Array.isArray(stats.recentUsers)
    ? stats.recentUsers
    : [];

  recentUsers.forEach(user => {
    const timestamp = getTimestamp(
      user.createdAt || user.created_at
    );

    if (!timestamp) return;
    if (timestamp < sevenDaysAgo) return;
    if (timestamp > now) return;

    const name =
      user.username ||
      user.email ||
      'Unknown User';

    events.push({
      ts: timestamp,
      icon: 'info',
      symbol: 'U',

      html: `
        <p>
          New user registered:
          <strong>${name}</strong>.
        </p>
      `
    });
  });

  // ===========================================
  // SORT NEWEST FIRST
  // ===========================================

  events.sort((a, b) => b.ts - a.ts);

  // ===========================================
  // LIMIT TO 7 ACTIVITIES
  // ===========================================

  const latest = events.slice(0, 7);

  // ===========================================
  // EMPTY STATE
  // ===========================================

  if (latest.length === 0) {
    list.innerHTML = `
      <li class="notification-item">

        <div class="notification__icon notification__icon--info">
          i
        </div>

        <div class="notification__content">

          <p>No recent activity in the last 7 days.</p>

          <span class="notification__time">
            No recent events
          </span>

        </div>

      </li>
    `;

    return;
  }

  // ===========================================
  // DISPLAY ACTIVITY
  // ===========================================

  list.innerHTML = latest.map(event => `
    <li class="notification-item">

      <div class="notification__icon notification__icon--${event.icon}">
        ${event.symbol}
      </div>

      <div class="notification__content">

        ${event.html}

        <span class="notification__time">
          ${timeAgo(event.ts)}
        </span>

      </div>

    </li>
  `).join('');
}

// ===============================================
// LATEST ORDERS TABLE
//
// Rules:
// - Newest orders first.
// - Maximum 5 displayed.
// - Existing table structure preserved.
// ===============================================

function renderLatestOrders(stats) {
  const tbody = $('.table-card tbody');

  if (!tbody) return;

  const orders = Array.isArray(stats.recentOrders)
    ? stats.recentOrders
    : [];

  // Sort orders by creation time, newest first
  const sortedOrders = [...orders].sort((a, b) => {
    return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
  });

  // Show only the 5 newest
  const latestOrders = sortedOrders.slice(0, 5);

  if (latestOrders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center">
          No recent orders found.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML = latestOrders.map(order => {
    const orderUserId =
      order.userId ||
      order.user?._id ||
      order.user?.id;

    const orderServiceId =
      order.serviceId ||
      order.service?._id ||
      order.service?.id;

    const userName =
      userMap[orderUserId] ||
      order.username ||
      order.user?.username ||
      'Unknown User';

    const serviceName =
      serviceMap[orderServiceId] ||
      order.serviceName ||
      order.service?.name ||
      'Unknown Service';

    const badge = getOrderBadgeClass(order.status);

    return `
      <tr>

        <td>
          #${String(order.id || order._id || '').substring(0, 8)}
        </td>

        <td>${userName}</td>

        <td>${serviceName}</td>

        <td>
          ${formatCurrency(order.charge || 0)}
        </td>

        <td>
          <span class="badge badge--${badge}">
            ${normalizeStatus(order.status) || 'unknown'}
          </span>
        </td>

        <td>
          ${formatDate(order.createdAt)}
        </td>

      </tr>
    `;
  }).join('');
}
