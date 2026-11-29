// ===============================================
// SMMMARIA ADMIN - ORDERS MODULE
// ===============================================

import { api } from '../utils/api.js';
import { formatCurrency, formatDate } from '../utils/formatter.js';

let allOrders = [];
let allUsers = [];
let allServices = [];

let userMap = {};
let serviceMap = {};
let serviceIdMap = {};

let currentUserView = null;
let currentPage = 1;
const PAGE_SIZE = 50;

let initialized = false;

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
    return String(status || 'pending')
        .toLowerCase()
        .replace(/\s+/g, '_');
}

function getUser(userId) {
    return allUsers.find(
        user => String(user.id) === String(userId)
    ) || {};
}

function getUserName(userId) {
    const user = getUser(userId);

    return user.username || user.email || 'Unknown User';
}

function getServiceName(order) {
    return serviceMap[String(order.serviceId)] || 'Unknown Service';
}

function getSupplierServiceId(order) {
    return serviceIdMap[String(order.serviceId)] || 'N/A';
}

function getUserOrders(userId) {
    return allOrders
        .filter(order => String(order.userId) === String(userId))
        .sort((a, b) => {
            return new Date(b.createdAt || 0) -
                   new Date(a.createdAt || 0);
        });
}

function getProgress(order) {
    const quantity = Number(order.quantity || 0);
    const remains = Number(order.remains || 0);
    const status = normalizeStatus(order.status);

    if (status === 'completed') {
        return 100;
    }

    if (quantity <= 0) {
        return 0;
    }

    if (
        status === 'processing' ||
        status === 'in_progress' ||
        status === 'partial'
    ) {
        return Math.max(
            0,
            Math.min(100, ((quantity - remains) / quantity) * 100)
        );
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

function getShortId(id) {
    return String(id || 'N/A').substring(0, 8);
}

function getSafeLink(link) {
    if (!link) return '';

    try {
        const url = new URL(link);

        if (url.protocol !== 'https:' && url.protocol !== 'http:') {
            return '';
        }

        return url.href;
    } catch {
        return '';
    }
}

function getDateValue(date) {
    if (!date) return 'N/A';

    try {
        return formatDate(date);
    } catch {
        return String(date);
    }
}

function getCurrency(value) {
    try {
        return formatCurrency(Number(value || 0));
    } catch {
        return String(value || 0);
    }
}

function getElement(id) {
    return document.getElementById(id);
}

// ===============================================
// INITIALIZATION
// ===============================================

export default async function initOrders() {
    if (initialized) return;

    const tableBody = getElement('orders-table-body');

    if (!tableBody) {
        console.error('Orders table body was not found.');
        return;
    }

    tableBody.innerHTML = `
        <tr>
            <td colspan="9" class="text-center">
                Loading orders...
            </td>
        </tr>
    `;

    try {
        const [ordersResponse, usersResponse, servicesResponse] =
            await Promise.all([
                api.getOrders(),
                api.getUsers(),
                api.getServices()
            ]);

        allOrders = Array.isArray(ordersResponse?.data)
            ? ordersResponse.data
            : [];

        allUsers = Array.isArray(usersResponse?.data)
            ? usersResponse.data
            : [];

        allServices = Array.isArray(servicesResponse?.data)
            ? servicesResponse.data
            : [];

        buildMaps();

        allOrders.sort((a, b) => {
            return new Date(b.createdAt || 0) -
                   new Date(a.createdAt || 0);
        });

        setupEventListeners();

        initialized = true;

        renderTable();

    } catch (error) {
        console.error('Orders loading error:', error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center text-danger">
                    Failed to load orders.
                    Please refresh the page.
                </td>
            </tr>
        `;
    }
}

// ===============================================
// LOOKUP MAPS
// ===============================================

function buildMaps() {
    userMap = {};
    serviceMap = {};
    serviceIdMap = {};

    allUsers.forEach(user => {
        userMap[String(user.id)] =
            user.username || user.email || 'Unknown User';
    });

    allServices.forEach(service => {
        serviceMap[String(service.id)] =
            service.name || 'Unknown Service';

        serviceIdMap[String(service.id)] =
            service.supplierServiceId ||
            service.supplier_service_id ||
            service.providerServiceId ||
            'N/A';
    });
}

// ===============================================
// EVENT LISTENERS
// ===============================================

function setupEventListeners() {
    if (initialized) return;

    // Search
    getElement('orders-search')?.addEventListener('input', () => {
        currentPage = 1;
        renderTable();
    });

    // Status filter
    getElement('orders-status-filter')?.addEventListener('change', () => {
        currentPage = 1;
        renderTable();
    });

    // User filter
    getElement('orders-user-filter')?.addEventListener('input', () => {
        currentPage = 1;
        renderTable();
    });

    // Clear filters
    getElement('clear-orders-filters')?.addEventListener('click', () => {
        if (getElement('orders-search')) {
            getElement('orders-search').value = '';
        }

        if (getElement('orders-status-filter')) {
            getElement('orders-status-filter').value = 'all';
        }

        if (getElement('orders-user-filter')) {
            getElement('orders-user-filter').value = '';
        }

        currentPage = 1;
        renderTable();
    });

    // Pagination
    getElement('orders-prev')?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderTable();
        }
    });

    getElement('orders-next')?.addEventListener('click', () => {
        const totalPages = getTotalPages();

        if (currentPage < totalPages) {
            currentPage++;
            renderTable();
        }
    });

    // Export all orders
    getElement('export-orders-csv')?.addEventListener('click', () => {
        downloadAllOrdersCSV();
    });

    getElement('export-orders-json')?.addEventListener('click', () => {
        downloadAllOrdersJSON();
    });

    // Back to all orders
    getElement('back-to-all-orders')?.addEventListener('click', () => {
        showAllOrders();
    });

    // User export
    getElement('download-user-data')?.addEventListener('click', () => {
        if (currentUserView) {
            downloadUserJSON(currentUserView);
        }
    });

    getElement('export-user-orders-csv')?.addEventListener('click', () => {
        if (currentUserView) {
            downloadUserCSV(currentUserView);
        }
    });

    // Order details modal
    getElement('close-order-details')?.addEventListener('click', closeOrderModal);

    getElement('close-order-details-footer')?.addEventListener('click', closeOrderModal);

    getElement('order-details-overlay')?.addEventListener('click', closeOrderModal);

    // Delegated order action buttons
    document.addEventListener('click', handleOrderActions);

    // Escape closes modal
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            closeOrderModal();
        }
    });
}

// ===============================================
// ACTION HANDLER
// ===============================================

function handleOrderActions(event) {
    const button = event.target.closest('[data-order-action]');

    if (!button) return;

    const action = button.dataset.orderAction;
    const orderId = button.dataset.orderId;
    const userId = button.dataset.userId;

    switch (action) {
        case 'view-order':
            showOrderDetails(orderId);
            break;

        case 'view-user-orders':
            showUserOrders(userId);
            break;

        case 'back-to-orders':
            showAllOrders();
            break;

        case 'download-user-csv':
            downloadUserCSV(userId);
            break;

        case 'download-user-json':
            downloadUserJSON(userId);
            break;

        case 'close-modal':
            closeOrderModal();
            break;
    }
}

// ===============================================
// FILTERING
// ===============================================

function getFilteredOrders() {
    const searchTerm = (
        getElement('orders-search')?.value || ''
    ).toLowerCase().trim();

    const selectedStatus = (
        getElement('orders-status-filter')?.value || 'all'
    ).toLowerCase();

    const userSearch = (
        getElement('orders-user-filter')?.value || ''
    ).toLowerCase().trim();

    return allOrders.filter(order => {
        const username = getUserName(order.userId).toLowerCase();

        const serviceName = getServiceName(order).toLowerCase();

        const supplierId = String(
            getSupplierServiceId(order)
        ).toLowerCase();

        const orderId = String(order.id || '').toLowerCase();

        const link = String(order.link || '').toLowerCase();

        const status = normalizeStatus(order.status);

        const matchesSearch =
            !searchTerm ||
            username.includes(searchTerm) ||
            serviceName.includes(searchTerm) ||
            supplierId.includes(searchTerm) ||
            orderId.includes(searchTerm) ||
            link.includes(searchTerm);

        const matchesStatus =
            selectedStatus === 'all' ||
            selectedStatus === 'all statuses' ||
            status === normalizeStatus(selectedStatus);

        const matchesUser =
            !userSearch ||
            username.includes(userSearch);

        return matchesSearch && matchesStatus && matchesUser;
    });
}

// ===============================================
// PAGINATION
// ===============================================

function getTotalPages() {
    const filteredOrders = getFilteredOrders();

    return Math.max(
        1,
        Math.ceil(filteredOrders.length / PAGE_SIZE)
    );
}

function updatePagination(totalItems) {
    const totalPages = Math.max(
        1,
        Math.ceil(totalItems / PAGE_SIZE)
    );

    const previousButton = getElement('orders-prev');
    const nextButton = getElement('orders-next');
    const currentButton = getElement('orders-page-current');

    if (previousButton) {
        previousButton.disabled = currentPage <= 1;
    }

    if (nextButton) {
        nextButton.disabled = currentPage >= totalPages;
    }

    if (currentButton) {
        currentButton.textContent = `${currentPage} / ${totalPages}`;
    }
}

// ===============================================
// RENDER ALL ORDERS
// ===============================================

function renderTable() {
    if (currentUserView) {
        renderUserOrdersPage(currentUserView);
        return;
    }

    const tableBody = getElement('orders-table-body');

    if (!tableBody) return;

    const filteredOrders = getFilteredOrders();

    const totalPages = Math.max(
        1,
        Math.ceil(filteredOrders.length / PAGE_SIZE)
    );

    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const startIndex = (currentPage - 1) * PAGE_SIZE;

    const pageOrders = filteredOrders.slice(
        startIndex,
        startIndex + PAGE_SIZE
    );

    updatePagination(filteredOrders.length);

    if (pageOrders.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center">
                    No orders found.
                </td>
            </tr>
        `;

        return;
    }

    let html = '';

    pageOrders.forEach(order => {
        const userName = getUserName(order.userId);
        const serviceName = getServiceName(order);
        const link = getSafeLink(order.link);

        html += `
            <tr>

                <td>
                    #${escapeHTML(getShortId(order.id))}
                </td>

                <td>
                    <button
                        type="button"
                        class="btn btn--outline btn--sm"
                        data-order-action="view-user-orders"
                        data-user-id="${escapeHTML(order.userId)}">
                        ${escapeHTML(userName)}
                    </button>
                </td>

                <td title="${escapeHTML(serviceName)}">
                    ${escapeHTML(serviceName)}
                </td>

                <td>
                    ${
                        link
                            ? `<a href="${escapeHTML(link)}"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="text-link">View Link</a>`
                            : 'N/A'
                    }
                </td>

                <td>
                    ${Number(order.quantity || 0).toLocaleString()}
                </td>

                <td>
                    ${escapeHTML(getCurrency(order.charge))}
                </td>

                <td>
                    ${getStatusBadge(order.status)}
                </td>

                <td>
                    ${escapeHTML(getDateValue(order.createdAt))}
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

    tableBody.innerHTML = html;
}

// ===============================================
// VIEW USER ORDERS
// ===============================================

function showUserOrders(userId) {
    if (!userId) return;

    currentUserView = String(userId);

    const allOrdersView = getElement('all-orders-view');
    const userOrdersView = getElement('user-orders-view');

    if (allOrdersView) {
        allOrdersView.classList.add('hidden');
    }

    if (userOrdersView) {
        userOrdersView.classList.add('active');
        userOrdersView.classList.remove('hidden');
    }

    renderUserOrdersPage(userId);

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

// ===============================================
// RETURN TO ALL ORDERS
// ===============================================

function showAllOrders() {
    currentUserView = null;

    const allOrdersView = getElement('all-orders-view');
    const userOrdersView = getElement('user-orders-view');

    if (allOrdersView) {
        allOrdersView.classList.remove('hidden');
    }

    if (userOrdersView) {
        userOrdersView.classList.remove('active');
        userOrdersView.classList.add('hidden');
    }

    renderTable();

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

// ===============================================
// RENDER USER ACCOUNT + ORDER HISTORY
// ===============================================

function renderUserOrdersPage(userId) {
    const user = getUser(userId);

    const userOrders = getUserOrders(userId);

    const username = user.username || user.email || 'Unknown User';

    const totalSpent = userOrders.reduce((sum, order) => {
        return sum + Number(order.charge || 0);
    }, 0);

    // User heading
    const title = getElement('selected-user-title');

    if (title) {
        title.textContent = `${username}'s Orders`;
    }

    const subtitle = getElement('selected-user-subtitle');

    if (subtitle) {
        subtitle.textContent =
            `Account information and ${userOrders.length} orders`;
    }

    // Account information
    const accountContainer = getElement('user-account-information');

    if (accountContainer) {
        const fields = [
            ['id', 'User ID', user.id],
            ['username', 'Username', user.username],
            ['email', 'Email', user.email],
            ['phone', 'Phone', user.phoneNumber || user.phone],
            ['accountId', 'Account ID', user.accountId || user.account_id],
            ['balance', 'Wallet Balance', getCurrency(user.balance)],
            ['status', 'Status', user.status],
            ['role', 'Role', user.role],
            ['createdAt', 'Registration Date', getDateValue(user.createdAt)],
            ['totalOrders', 'Total Orders', userOrders.length],
            ['totalSpent', 'Total Order Charges', getCurrency(totalSpent)]
        ];

        accountContainer.innerHTML = fields.map(field => {
            const label = field[1];
            const value = field[2];

            return `
                <div class="user-info-item">

                    <span class="user-info-label">
                        ${escapeHTML(label)}
                    </span>

                    <span class="user-info-value">
                        ${escapeHTML(value ?? 'N/A')}
                    </span>

                </div>
            `;
        }).join('');
    }

    // User orders table
    const tableBody = getElement('user-orders-table-body');

    if (!tableBody) return;

    if (userOrders.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center">
                    This user has no orders.
                </td>
            </tr>
        `;

        return;
    }

    let html = '';

    userOrders.forEach(order => {
        const serviceName = getServiceName(order);
        const link = getSafeLink(order.link);

        html += `
            <tr>

                <td>
                    #${escapeHTML(getShortId(order.id))}
                </td>

                <td title="${escapeHTML(serviceName)}">
                    ${escapeHTML(serviceName)}
                </td>

                <td>
                    ${
                        link
                            ? `<a href="${escapeHTML(link)}"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="text-link">View Link</a>`
                            : 'N/A'
                    }
                </td>

                <td>
                    ${Number(order.quantity || 0).toLocaleString()}
                </td>

                <td>
                    ${escapeHTML(getCurrency(order.charge))}
                </td>

                <td>
                    ${getStatusBadge(order.status)}
                </td>

                <td>
                    ${escapeHTML(getDateValue(order.createdAt))}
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

    tableBody.innerHTML = html;
}

// ===============================================
// ORDER DETAILS
// ===============================================

function showOrderDetails(orderId) {
    const order = allOrders.find(
        item => String(item.id) === String(orderId)
    );

    if (!order) return;

    const user = getUser(order.userId);

    const serviceName = getServiceName(order);

    const progress = getProgress(order);

    const details = [
        ['Order ID', order.id],
        ['Username', user.username],
        ['User ID', user.id],
        ['Email', user.email],
        ['Phone', user.phoneNumber || user.phone],
        ['Account ID', user.accountId || user.account_id],
        ['Wallet Balance', getCurrency(user.balance)],
        ['Service', serviceName],
        ['Service ID', order.serviceId],
        ['Supplier Service ID', getSupplierServiceId(order)],
        ['Link', order.link],
        ['Quantity', order.quantity],
        ['Charge', getCurrency(order.charge)],
        ['Start Count', order.startCount ?? order.start_count],
        ['Remains', order.remains],
        ['Progress', `${progress.toFixed(0)}%`],
        ['Status', order.status],
        ['Created At', order.createdAt],
        ['Updated At', order.updatedAt],
        ['Provider Order ID', order.providerOrderId || order.externalOrderId]
    ];

    const content = getElement('order-details-content');

    if (!content) return;

    content.innerHTML = details.map(([label, value]) => {
        return `
            <div class="order-detail-item">

                <span class="order-detail-label">
                    ${escapeHTML(label)}
                </span>

                <span class="order-detail-value">
                    ${escapeHTML(value ?? 'N/A')}
                </span>

            </div>
        `;
    }).join('');

    const modal = getElement('order-details-modal');

    if (modal) {
        modal.classList.add('active');
    }
}

// ===============================================
// CLOSE ORDER DETAILS
// ===============================================

function closeOrderModal() {
    const modal = getElement('order-details-modal');

    if (modal) {
        modal.classList.remove('active');
    }
}

// ===============================================
// CSV HELPERS
// ===============================================

function csvEscape(value) {
    const text = String(value ?? '');

    return `"${text.replace(/"/g, '""')}"`;
}

function rowsToCSV(rows) {
    return rows.map(row => {
        return row.map(csvEscape).join(',');
    }).join('\r\n');
}

// ===============================================
// EXPORT ALL ORDERS CSV
// ===============================================

function downloadAllOrdersCSV() {
    const rows = [
        [
            'Order ID',
            'User ID',
            'Username',
            'Email',
            'Service',
            'Service ID',
            'Supplier Service ID',
            'Link',
            'Quantity',
            'Charge',
            'Start Count',
            'Remains',
            'Progress',
            'Status',
            'Created At',
            'Updated At'
        ]
    ];

    allOrders.forEach(order => {
        const user = getUser(order.userId);

        rows.push([
            order.id,
            order.userId,
            user.username,
            user.email,
            getServiceName(order),
            order.serviceId,
            getSupplierServiceId(order),
            order.link,
            order.quantity,
            order.charge,
            order.startCount ?? order.start_count,
            order.remains,
            `${getProgress(order).toFixed(0)}%`,
            order.status,
            order.createdAt,
            order.updatedAt
        ]);
    });

    downloadFile(
        rowsToCSV(rows),
        'smmaria-all-orders.csv',
        'text/csv;charset=utf-8'
    );
}

// ===============================================
// EXPORT ALL ORDERS JSON
// ===============================================

function downloadAllOrdersJSON() {
    const exportData = {
        exportedAt: new Date().toISOString(),

        totalOrders: allOrders.length,

        orders: allOrders.map(order => ({
            ...order,
            username: getUserName(order.userId),
            serviceName: getServiceName(order),
            supplierServiceId: getSupplierServiceId(order)
        }))
    };

    downloadFile(
        JSON.stringify(exportData, null, 2),
        'smmaria-all-orders.json',
        'application/json'
    );
}

// ===============================================
// EXPORT USER CSV
// ===============================================

function downloadUserCSV(userId) {
    const user = getUser(userId);

    const userOrders = getUserOrders(userId);

    const rows = [];

    rows.push(['USER ACCOUNT INFORMATION']);

    rows.push(['User ID', user.id]);
    rows.push(['Username', user.username]);
    rows.push(['Email', user.email]);
    rows.push(['Phone', user.phoneNumber || user.phone]);
    rows.push(['Account ID', user.accountId || user.account_id]);
    rows.push(['Wallet Balance', user.balance]);
    rows.push(['Status', user.status]);
    rows.push(['Role', user.role]);
    rows.push(['Registration Date', user.createdAt]);
    rows.push(['Total Orders', userOrders.length]);

    rows.push([]);

    rows.push(['USER ORDER HISTORY']);

    rows.push([
        'Order ID',
        'Service',
        'Service ID',
        'Supplier Service ID',
        'Link',
        'Quantity',
        'Charge',
        'Start Count',
        'Remains',
        'Progress',
        'Status',
        'Created At',
        'Updated At'
    ]);

    userOrders.forEach(order => {
        rows.push([
            order.id,
            getServiceName(order),
            order.serviceId,
            getSupplierServiceId(order),
            order.link,
            order.quantity,
            order.charge,
            order.startCount ?? order.start_count,
            order.remains,
            `${getProgress(order).toFixed(0)}%`,
            order.status,
            order.createdAt,
            order.updatedAt
        ]);
    });

    downloadFile(
        rowsToCSV(rows),
        `${safeFilename(user.username || user.id)}-account-orders.csv`,
        'text/csv;charset=utf-8'
    );
}

// ===============================================
// EXPORT USER JSON
// ===============================================

function downloadUserJSON(userId) {
    const user = getUser(userId);

    const userOrders = getUserOrders(userId);

    const exportData = {
        exportedAt: new Date().toISOString(),

        account: user,

        orderSummary: {
            totalOrders: userOrders.length,

            totalCharges: userOrders.reduce(
                (sum, order) => sum + Number(order.charge || 0),
                0
            )
        },

        orders: userOrders.map(order => ({
            ...order,
            serviceName: getServiceName(order),
            supplierServiceId: getSupplierServiceId(order),
            progress: getProgress(order)
        }))
    };

    downloadFile(
        JSON.stringify(exportData, null, 2),
        `${safeFilename(user.username || user.id)}-full-data.json`,
        'application/json'
    );
}

// ===============================================
// DOWNLOAD HELPER
// ===============================================

function safeFilename(value) {
    return String(value || 'download')
        .replace(/[^a-z0-9_-]/gi, '_')
        .substring(0, 80);
}

function downloadFile(content, filename, mimeType) {
    const blob = new Blob(
        [content],
        { type: mimeType }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}
