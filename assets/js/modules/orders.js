// ===============================================
// Admin Orders Module
// ===============================================

import { api } from '../utils/api.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';

let allOrders = [];
let userMap = {};
let serviceMap = {};
let serviceIdMap = {};
let allUsers = [];

let currentUserView = null;

// ===============================================
// HELPERS
// ===============================================

function escapeHTML(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeStatus(status) {
    return String(status || 'pending').toLowerCase().replace(/\s+/g, '_');
}

function getUser(userId) {
    return allUsers.find(user => String(user.id) === String(userId)) || {};
}

function getUserOrders(userId) {
    return allOrders
        .filter(order => String(order.userId) === String(userId))
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

function getServiceName(order) {
    return serviceMap[order.serviceId] || 'Unknown Service';
}

function getSupplierServiceId(order) {
    return serviceIdMap[order.serviceId] || 'N/A';
}

function getProgress(order) {
    const quantity = Number(order.quantity || 0);
    const remains = Number(order.remains || 0);

    if (normalizeStatus(order.status) === 'completed') {
        return 100;
    }

    if (quantity <= 0) {
        return 0;
    }

    if (
        normalizeStatus(order.status) === 'processing' ||
        normalizeStatus(order.status) === 'in_progress' ||
        normalizeStatus(order.status) === 'partial'
    ) {
        return Math.max(0, Math.min(100, ((quantity - remains) / quantity) * 100));
    }

    return 0;
}

function getStatusBadge(status) {
    const normalized = normalizeStatus(status);

    return `
        <span class="badge badge--${escapeHTML(normalized)}">
            ${escapeHTML(status || 'Pending')}
        </span>
    `;
}

function getUserName(userId) {
    const user = getUser(userId);

    return user.username || user.email || 'Unknown User';
}

// ===============================================
// INITIALIZATION
// ===============================================

export default async function initOrders() {
    const container = document.querySelector('.table-card');

    if (!container) return;

    const toolbar = container.querySelector('.table-toolbar');

    container.innerHTML = '';

    if (toolbar) {
        container.appendChild(toolbar);
    }

    container.insertAdjacentHTML(
        'beforeend',
        `<p class="text-center text-muted" style="padding:25px;">Loading orders...</p>`
    );

    try {
        const [ordersRes, usersRes, servicesRes] = await Promise.all([
            api.getOrders(),
            api.getUsers(),
            api.getServices()
        ]);

        allOrders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        allUsers = Array.isArray(usersRes.data) ? usersRes.data : [];

        const services = Array.isArray(servicesRes.data)
            ? servicesRes.data
            : [];

        // Reset maps
        userMap = {};
        serviceMap = {};
        serviceIdMap = {};

        // User lookup
        allUsers.forEach(user => {
            userMap[user.id] = user.username || user.email || 'Unknown User';
        });

        // Service lookup
        services.forEach(service => {
            serviceMap[service.id] = service.name || 'Unknown Service';

            serviceIdMap[service.id] =
                service.supplierServiceId ||
                service.supplier_service_id ||
                'N/A';
        });

        // Newest orders first
        allOrders.sort((a, b) => {
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

        setupEventListeners();

        renderTable();

    } catch (error) {
        console.error('Failed to load orders:', error);

        container.innerHTML = '';

        if (toolbar) {
            container.appendChild(toolbar);
        }

        container.insertAdjacentHTML(
            'beforeend',
            `<p class="text-center text-danger" style="padding:25px;">
                Failed to load orders.
            </p>`
        );
    }
}

// ===============================================
// EVENT LISTENERS
// ===============================================

function setupEventListeners() {
    const container = document.querySelector('.table-card');

    if (!container) return;

    const searchInput = container.querySelector(
        '.table-toolbar input[type="text"], .table-toolbar input[type="search"]'
    );

    const statusFilter = container.querySelector(
        '.table-toolbar select'
    );

    if (searchInput) {
        searchInput.addEventListener('input', renderTable);
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', renderTable);
    }

    // Delegated click handler
    container.addEventListener('click', function (event) {
        const button = event.target.closest('[data-order-action]');

        if (!button) return;

        const action = button.dataset.orderAction;

        if (action === 'view-order') {
            showOrderDetails(button.dataset.orderId);
        }

        if (action === 'view-user-orders') {
            showUserOrders(button.dataset.userId);
        }

        if (action === 'back-to-orders') {
            currentUserView = null;
            renderTable();
        }

        if (action === 'download-user-csv') {
            downloadUserCSV(button.dataset.userId);
        }

        if (action === 'download-user-json') {
            downloadUserJSON(button.dataset.userId);
        }

        if (action === 'close-modal') {
            closeModal();
        }
    });
}

// ===============================================
// MAIN TABLE
// ===============================================

function renderTable() {
    const container = document.querySelector('.table-card');

    if (!container) return;

    if (currentUserView) {
        renderUserOrdersPage(currentUserView);
        return;
    }

    const toolbar = container.querySelector('.table-toolbar');

    const searchInput = toolbar?.querySelector(
        'input[type="text"], input[type="search"]'
    );

    const statusFilter = toolbar?.querySelector('select');

    const searchTerm = searchInput
        ? searchInput.value.toLowerCase().trim()
        : '';

    const selectedStatus = statusFilter
        ? statusFilter.value.toLowerCase()
        : '';

    const filteredOrders = allOrders.filter(order => {
        const userName = getUserName(order.userId).toLowerCase();
        const serviceName = getServiceName(order).toLowerCase();
        const supplierId = String(getSupplierServiceId(order)).toLowerCase();
        const orderId = String(order.id || '').toLowerCase();
        const orderLink = String(order.link || '').toLowerCase();

        const matchesSearch =
            !searchTerm ||
            userName.includes(searchTerm) ||
            serviceName.includes(searchTerm) ||
            supplierId.includes(searchTerm) ||
            orderId.includes(searchTerm) ||
            orderLink.includes(searchTerm);

        const statusValue = normalizeStatus(order.status);

        const matchesStatus =
            !selectedStatus ||
            selectedStatus === 'all' ||
            selectedStatus === 'all statuses' ||
            statusValue === normalizeStatus(selectedStatus);

        return matchesSearch && matchesStatus;
    });

    // Ensure newest orders always come first
    filteredOrders.sort((a, b) => {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    container.innerHTML = '';

    if (toolbar) {
        container.appendChild(toolbar);
    }

    if (filteredOrders.length === 0) {
        container.insertAdjacentHTML(
            'beforeend',
            `<p class="text-center text-muted" style="padding:25px;">
                No orders match your filters.
            </p>`
        );

        return;
    }

    // Group by user
    const groupedByUser = {};

    filteredOrders.forEach(order => {
        const userId = order.userId || 'unknown';

        if (!groupedByUser[userId]) {
            groupedByUser[userId] = [];
        }

        groupedByUser[userId].push(order);
    });

    let html = '';

    for (const userId of Object.keys(groupedByUser)) {
        const userOrders = groupedByUser[userId];
        const userName = getUserName(userId);

        html += `
            <div class="card order-user-card"
                 style="margin-top:20px;box-shadow:none;border:1px solid var(--border-color);">

                <div class="card__header"
                     style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">

                    <h3 class="card__title" style="margin:0;">
                        ${escapeHTML(userName)}
                    </h3>

                    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">

                        <span class="badge badge--info">
                            ${userOrders.length} Orders
                        </span>

                        <button
                            type="button"
                            class="btn btn--primary btn--sm"
                            data-order-action="view-user-orders"
                            data-user-id="${escapeHTML(userId)}">

                            View User Orders
                        </button>

                    </div>
                </div>

                <div class="table-responsive">
                    <table class="table datatable">

                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Service</th>
                                <th>Service ID</th>
                                <th>Link</th>
                                <th>Quantity</th>
                                <th>Charge</th>
                                <th>Progress</th>
                                <th>Status</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
        `;

        userOrders.forEach(order => {
            const serviceName = getServiceName(order);
            const supplierServiceId = getSupplierServiceId(order);
            const progress = getProgress(order);

            const shortServiceName =
                serviceName.length > 35
                    ? serviceName.substring(0, 35) + '...'
                    : serviceName;

            const safeLink = escapeHTML(order.link || '#');

            html += `
                <tr>

                    <td>
                        #${escapeHTML(String(order.id || 'N/A').substring(0, 8))}
                    </td>

                    <td title="${escapeHTML(serviceName)}">
                        ${escapeHTML(shortServiceName)}
                    </td>

                    <td>
                        <span style="font-weight:600;color:var(--color-gold);">
                            ${escapeHTML(supplierServiceId)}
                        </span>
                    </td>

                    <td>
                        ${
                            order.link
                                ? `<a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="text-link">View Link</a>`
                                : 'N/A'
                        }
                    </td>

                    <td>
                        ${Number(order.quantity || 0).toLocaleString()}
                    </td>

                    <td>
                        ${formatCurrency(order.charge || 0)}
                    </td>

                    <td>
                        <div class="progress-bar">
                            <div
                                class="progress-bar__fill"
                                style="width:${progress.toFixed(0)}%;">
                            </div>
                        </div>

                        <small>${progress.toFixed(0)}%</small>
                    </td>

                    <td>
                        ${getStatusBadge(order.status)}
                    </td>

                    <td>
                        ${formatDate(order.createdAt)}
                    </td>

                    <td>
                        <button
                            type="button"
                            class="btn btn--outline btn--sm"
                            data-order-action="view-order"
                            data-order-id="${escapeHTML(order.id)}">

                            View
                        </button>
                    </td>

                </tr>
            `;
        });

        html += `
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    container.insertAdjacentHTML('beforeend', html);
}

// ===============================================
// INDIVIDUAL ORDER DETAILS
// ===============================================

function showOrderDetails(orderId) {
    const order = allOrders.find(
        item => String(item.id) === String(orderId)
    );

    if (!order) return;

    const user = getUser(order.userId);

    const serviceName = getServiceName(order);
    const supplierServiceId = getSupplierServiceId(order);
    const progress = getProgress(order);

    const details = [
        ['Order ID', order.id],
        ['Username', user.username],
        ['User ID', user.id],
        ['Email', user.email],
        ['Phone', user.phoneNumber || user.phone],
        ['Account ID', user.accountId || user.account_id],
        ['Service', serviceName],
        ['Supplier Service ID', supplierServiceId],
        ['Link', order.link],
        ['Quantity', order.quantity],
        ['Charge', formatCurrency(order.charge || 0)],
        ['Start Count', order.startCount ?? order.start_count],
        ['Remains', order.remains],
        ['Progress', `${progress.toFixed(0)}%`],
        ['Status', order.status],
        ['Created', formatDate(order.createdAt)],
        ['Updated', formatDate(order.updatedAt)],
        ['Provider Order ID', order.providerOrderId || order.externalOrderId]
    ];

    let rows = '';

    details.forEach(([label, value]) => {
        if (value === undefined || value === null || value === '') {
            value = 'N/A';
        }

        rows += `
            <div style="
                display:grid;
                grid-template-columns:minmax(140px, 35%) 1fr;
                gap:12px;
                padding:12px 0;
                border-bottom:1px solid var(--border-color);
            ">

                <strong>${escapeHTML(label)}</strong>

                <span style="word-break:break-word;">
                    ${escapeHTML(value)}
                </span>

            </div>
        `;
    });

    openModal(`
        <h2 style="margin-bottom:15px;">Order Details</h2>

        <div style="max-height:65vh;overflow:auto;">
            ${rows}
        </div>

        <div style="display:flex;justify-content:flex-end;margin-top:20px;">
            <button
                type="button"
                class="btn btn--primary"
                data-order-action="close-modal">
                Close
            </button>
        </div>
    `);
}

// ===============================================
// USER-SPECIFIC ORDERS PAGE
// ===============================================

function showUserOrders(userId) {
    currentUserView = userId;
    renderUserOrdersPage(userId);
}

function renderUserOrdersPage(userId) {
    const container = document.querySelector('.table-card');

    if (!container) return;

    const toolbar = container.querySelector('.table-toolbar');

    const user = getUser(userId);
    const userOrders = getUserOrders(userId);

    const username = user.username || 'Unknown User';

    const totalSpent = userOrders.reduce((sum, order) => {
        return sum + Number(order.charge || 0);
    }, 0);

    const accountDetails = [
        ['User ID', user.id],
        ['Username', user.username],
        ['Email', user.email],
        ['Phone Number', user.phoneNumber || user.phone],
        ['Account ID', user.accountId || user.account_id],
        ['Balance', formatCurrency(user.balance || 0)],
        ['Status', user.status],
        ['Role', user.role],
        ['Registration Date', formatDate(user.createdAt)],
        ['Total Orders', userOrders.length],
        ['Total Order Charges', formatCurrency(totalSpent)]
    ];

    let accountHTML = '';

    accountDetails.forEach(([label, value]) => {
        if (value === undefined || value === null || value === '') {
            value = 'N/A';
        }

        accountHTML += `
            <div style="
                padding:12px;
                border:1px solid var(--border-color);
                border-radius:8px;
            ">
                <small class="text-muted">
                    ${escapeHTML(label)}
                </small>

                <div style="margin-top:6px;word-break:break-word;font-weight:600;">
                    ${escapeHTML(value)}
                </div>
            </div>
        `;
    });

    container.innerHTML = '';

    if (toolbar) {
        container.appendChild(toolbar);
    }

    let html = `
        <div style="padding:15px 0;">

            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:12px;
                flex-wrap:wrap;
                margin-bottom:20px;
            ">

                <div>
                    <h2>${escapeHTML(username)}'s Orders</h2>

                    <p class="text-muted">
                        Complete account information and order history
                    </p>
                </div>

                <button
                    type="button"
                    class="btn btn--outline"
                    data-order-action="back-to-orders">

                    ← Back to All Orders
                </button>

            </div>

            <div class="card" style="margin-bottom:20px;">

                <div class="card__header">
                    <h3 class="card__title">User Account Information</h3>
                </div>

                <div style="
                    padding:15px;
                    display:grid;
                    grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
                    gap:12px;
                ">
                    ${accountHTML}
                </div>

                <div style="
                    display:flex;
                    gap:10px;
                    flex-wrap:wrap;
                    padding:0 15px 15px;
                ">

                    <button
                        type="button"
                        class="btn btn--primary"
                        data-order-action="download-user-csv"
                        data-user-id="${escapeHTML(userId)}">

                        Download Account & Orders CSV
                    </button>

                    <button
                        type="button"
                        class="btn btn--outline"
                        data-order-action="download-user-json"
                        data-user-id="${escapeHTML(userId)}">

                        Download Full JSON
                    </button>

                </div>

            </div>

            <div class="card">

                <div class="card__header">
                    <h3 class="card__title">
                        All Orders (${userOrders.length})
                    </h3>
                </div>

                <div class="table-responsive">
                    <table class="table datatable">

                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Service</th>
                                <th>Service ID</th>
                                <th>Link</th>
                                <th>Quantity</th>
                                <th>Charge</th>
                                <th>Progress</th>
                                <th>Status</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
    `;

    if (userOrders.length === 0) {
        html += `
            <tr>
                <td colspan="10" class="text-center">
                    This user has no orders.
                </td>
            </tr>
        `;
    }

    userOrders.forEach(order => {
        const serviceName = getServiceName(order);
        const progress = getProgress(order);

        html += `
            <tr>

                <td>
                    #${escapeHTML(String(order.id || 'N/A').substring(0, 8))}
                </td>

                <td title="${escapeHTML(serviceName)}">
                    ${escapeHTML(serviceName)}
                </td>

                <td>
                    ${escapeHTML(getSupplierServiceId(order))}
                </td>

                <td>
                    ${
                        order.link
                            ? `<a href="${escapeHTML(order.link)}" target="_blank" rel="noopener noreferrer" class="text-link">View Link</a>`
                            : 'N/A'
                    }
                </td>

                <td>
                    ${Number(order.quantity || 0).toLocaleString()}
                </td>

                <td>
                    ${formatCurrency(order.charge || 0)}
                </td>

                <td>
                    <div class="progress-bar">
                        <div
                            class="progress-bar__fill"
                            style="width:${progress.toFixed(0)}%;">
                        </div>
                    </div>

                    <small>${progress.toFixed(0)}%</small>
                </td>

                <td>
                    ${getStatusBadge(order.status)}
                </td>

                <td>
                    ${formatDate(order.createdAt)}
                </td>

                <td>
                    <button
                        type="button"
                        class="btn btn--outline btn--sm"
                        data-order-action="view-order"
                        data-order-id="${escapeHTML(order.id)}">

                        View
                    </button>
                </td>

            </tr>
        `;
    });

    html += `
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    `;

    container.insertAdjacentHTML('beforeend', html);
}

// ===============================================
// DOWNLOAD USER CSV
// ===============================================

function downloadUserCSV(userId) {
    const user = getUser(userId);
    const userOrders = getUserOrders(userId);

    const rows = [];

    // Account information section
    rows.push(['USER ACCOUNT INFORMATION']);
    rows.push(['User ID', user.id || '']);
    rows.push(['Username', user.username || '']);
    rows.push(['Email', user.email || '']);
    rows.push(['Phone', user.phoneNumber || user.phone || '']);
    rows.push(['Account ID', user.accountId || user.account_id || '']);
    rows.push(['Balance', user.balance || 0]);
    rows.push(['Status', user.status || '']);
    rows.push(['Role', user.role || '']);
    rows.push(['Registration Date', user.createdAt || '']);
    rows.push([]);

    // Orders section
    rows.push(['USER ORDER HISTORY']);

    rows.push([
        'Order ID',
        'Service',
        'Supplier Service ID',
        'Link',
        'Quantity',
        'Charge',
        'Start Count',
        'Remains',
        'Status',
        'Created At',
        'Updated At'
    ]);

    userOrders.forEach(order => {
        rows.push([
            order.id || '',
            getServiceName(order),
            getSupplierServiceId(order),
            order.link || '',
            order.quantity || 0,
            order.charge || 0,
            order.startCount ?? order.start_count ?? '',
            order.remains ?? '',
            order.status || '',
            order.createdAt || '',
            order.updatedAt || ''
        ]);
    });

    const csv = rows.map(row =>
        row.map(value => {
            const text = String(value ?? '');

            return `"${text.replace(/"/g, '""')}"`;
        }).join(',')
    ).join('\n');

    downloadFile(
        csv,
        `${safeFilename(user.username || user.id || 'user')}-orders.csv`,
        'text/csv;charset=utf-8'
    );
}

// ===============================================
// DOWNLOAD USER JSON
// ===============================================

function downloadUserJSON(userId) {
    const user = getUser(userId);
    const userOrders = getUserOrders(userId);

    const exportData = {
        exportedAt: new Date().toISOString(),

        account: user,

        orders: userOrders.map(order => ({
            ...order,
            serviceName: getServiceName(order),
            supplierServiceId: getSupplierServiceId(order)
        }))
    };

    downloadFile(
        JSON.stringify(exportData, null, 2),
        `${safeFilename(user.username || user.id || 'user')}-full-data.json`,
        'application/json'
    );
}

// ===============================================
// FILE DOWNLOAD HELPERS
// ===============================================

function safeFilename(value) {
    return String(value || 'download')
        .replace(/[^a-z0-9_-]/gi, '_')
        .substring(0, 80);
}

function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ===============================================
// MODAL
// ===============================================

function openModal(content) {
    closeModal();

    const modal = document.createElement('div');

    modal.id = 'orders-details-modal';

    modal.style.cssText = `
        position:fixed;
        inset:0;
        z-index:99999;
        display:flex;
        align-items:center;
        justify-content:center;
        padding:20px;
        background:rgba(0,0,0,0.65);
    `;

    modal.innerHTML = `
        <div style="
            width:100%;
            max-width:700px;
            max-height:90vh;
            overflow:auto;
            padding:24px;
            border-radius:12px;
            background:var(--bg-card, #1e293b);
            color:var(--text-primary, #f1f5f9);
            border:1px solid var(--border-color, #334155);
        ">
            ${content}
        </div>
    `;

    modal.addEventListener('click', event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    document.body.appendChild(modal);
}

function closeModal() {
    document.getElementById('orders-details-modal')?.remove();
}
