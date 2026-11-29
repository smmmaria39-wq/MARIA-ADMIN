// ===============================================
// SMMMARIA ADMIN - REPORTS & ANALYTICS MODULE
// ===============================================

import { api } from '../utils/api.js';
import { formatCurrency } from '../utils/formatter.js';
import { showToast } from '../components/toast.js';

let dataset = {
    users: [],
    orders: [],
    payments: [],
    suppliers: []
};

let filtered = {
    orders: [],
    payments: []
};

// ===============================================
// HELPERS
// ===============================================

function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function statusOf(item) {
    return String(item?.status || 'unknown')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '_');
}

function dateOf(item) {
    const value =
        item?.createdAt ||
        item?.created_at ||
        item?.date ||
        item?.timestamp;

    if (!value) return null;

    const date = typeof value === 'number'
        ? new Date(value < 1e12 ? value * 1000 : value)
        : new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
}

function extractArray(response) {
    if (Array.isArray(response)) {
        return response;
    }

    if (Array.isArray(response?.data)) {
        return response.data;
    }

    if (Array.isArray(response?.data?.data)) {
        return response.data.data;
    }

    if (Array.isArray(response?.results)) {
        return response.results;
    }

    return [];
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString();
}

function getSupplierName(order) {
    return (
        order.supplierName ||
        order.supplier_name ||
        order.supplier ||
        order.providerName ||
        order.provider_name ||
        order.supplierId ||
        order.supplier_id ||
        order.providerId ||
        order.provider_id ||
        ''
    );
}

function getOrderAmount(order) {
    return Number(
        order.charge ??
        order.amount ??
        order.price ??
        0
    ) || 0;
}

function getPaymentAmount(payment) {
    return Number(
        payment.amount ??
        payment.value ??
        payment.total ??
        0
    ) || 0;
}

function getDateKey(date) {
    return date.toISOString().slice(0, 10);
}

function getDateLabel(date) {
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric'
    });
}

function escapeCSV(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

// ===============================================
// INITIALIZATION
// ===============================================

export default async function initReports() {

    const statisticIds = [
        'r-users',
        'r-orders',
        'r-revenue',
        'r-pending'
    ];

    try {

        const [
            usersResponse,
            ordersResponse,
            paymentsResponse,
            suppliersResponse
        ] = await Promise.all([
            api.getUsers(),
            api.getOrders(),
            api.getPayments(),
            api.getSuppliers()
        ]);

        dataset = {
            users: extractArray(usersResponse),
            orders: extractArray(ordersResponse),
            payments: extractArray(paymentsResponse),
            suppliers: extractArray(suppliersResponse)
        };

        // Apply filters
        document
            .getElementById('apply-report-filter')
            ?.addEventListener('click', render);

        // Reset filters
        document
            .getElementById('reset-report-filter')
            ?.addEventListener('click', () => {

                const from = document.getElementById('report-from');
                const to = document.getElementById('report-to');

                if (from) from.value = '';
                if (to) to.value = '';

                render();
            });

        // Export report
        document
            .getElementById('export-report')
            ?.addEventListener('click', exportCsv);

        // Initial rendering
        render();

    } catch (error) {

        console.error('Reports loading failed:', error);

        statisticIds.forEach(id => {
            const element = document.getElementById(id);

            if (element) {
                element.textContent = 'Unavailable';
            }
        });

        showToast(
            'Reports could not load. Check the API connection.',
            'error'
        );
    }
}

// ===============================================
// DATE FILTER
// ===============================================

function withinDateRange(item) {

    const date = dateOf(item);

    // Keep records without a valid date
    if (!date) return true;

    const fromValue =
        document.getElementById('report-from')?.value;

    const toValue =
        document.getElementById('report-to')?.value;

    if (fromValue) {
        const fromDate = new Date(`${fromValue}T00:00:00`);

        if (date < fromDate) {
            return false;
        }
    }

    if (toValue) {
        const toDate = new Date(`${toValue}T23:59:59.999`);

        if (date > toDate) {
            return false;
        }
    }

    return true;
}

// ===============================================
// STATUS COUNTS
// ===============================================

function countStatuses(items) {

    return items.reduce((result, item) => {

        const status = statusOf(item);

        result[status] = (result[status] || 0) + 1;

        return result;

    }, {});
}

// ===============================================
// MAIN RENDER
// ===============================================

function render() {

    const orders = dataset.orders.filter(withinDateRange);
    const payments = dataset.payments.filter(withinDateRange);

    filtered = {
        orders,
        payments
    };

    // ===========================================
    // STATISTICS
    // ===========================================

    const approvedPayments = payments.filter(payment =>
        statusOf(payment) === 'approved'
    );

    const revenue = approvedPayments.reduce(
        (total, payment) => total + getPaymentAmount(payment),
        0
    );

    const pendingOrders = orders.filter(order =>
        ['pending', 'processing', 'in_progress'].includes(
            statusOf(order)
        )
    );

    setText('r-users', formatNumber(dataset.users.length));

    setText('r-orders', formatNumber(orders.length));

    setText('r-revenue', formatCurrency(revenue));

    setText('r-pending', formatNumber(pendingOrders.length));

    // ===========================================
    // STATUS REPORTS
    // ===========================================

    const orderStatuses = countStatuses(orders);
    const paymentStatuses = countStatuses(payments);

    renderBreakdown(
        'order-status-report',
        orderStatuses
    );

    renderBreakdown(
        'payment-status-report',
        paymentStatuses
    );

    // ===========================================
    // CHARTS
    // ===========================================

    renderStatusChart(
        'reports-order-status-chart',
        orderStatuses,
        'Orders'
    );

    renderStatusChart(
        'reports-payment-status-chart',
        paymentStatuses,
        'Payments'
    );

    renderOrdersTrend(
        'reports-orders-chart',
        orders
    );

    // ===========================================
    // SUPPLIER REPORT
    // ===========================================

    renderSuppliers(orders);
}

// ===============================================
// TEXT HELPERS
// ===============================================

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

// ===============================================
// STATUS BREAKDOWN
// ===============================================

function renderBreakdown(id, counts) {

    const element = document.getElementById(id);

    if (!element) return;

    const entries = Object.entries(counts)
        .sort((a, b) => b[1] - a[1]);

    if (!entries.length) {

        element.innerHTML = `
            <p class="report-empty">
                No records in this date range.
            </p>
        `;

        return;
    }

    element.innerHTML = entries.map(([status, count]) => `
        <div class="report-row">

            <span class="report-row__label">
                ${safe(status.replace(/_/g, ' '))}
            </span>

            <strong class="report-row__value">
                ${formatNumber(count)}
            </strong>

        </div>
    `).join('');
}

// ===============================================
// SVG STATUS CHART
// ===============================================

function renderStatusChart(id, counts, label) {

    const container = document.getElementById(id);

    if (!container) return;

    const entries = Object.entries(counts)
        .sort((a, b) => b[1] - a[1]);

    if (!entries.length) {

        container.innerHTML = `
            <div class="report-chart-empty">
                No ${safe(label.toLowerCase())} available.
            </div>
        `;

        return;
    }

    const maxValue = Math.max(
        ...entries.map(entry => entry[1]),
        1
    );

    const chartWidth = 700;
    const rowHeight = 48;
    const chartHeight = entries.length * rowHeight + 20;

    const barX = 180;
    const barWidth = 430;

    let svg = `
        <svg
            viewBox="0 0 ${chartWidth} ${chartHeight}"
            class="report-svg-chart"
            role="img"
            aria-label="${safe(label)} status chart"
        >
    `;

    entries.forEach(([status, count], index) => {

        const y = index * rowHeight + 10;

        const width = Math.max(
            3,
            (count / maxValue) * barWidth
        );

        const displayStatus = status
            .replace(/_/g, ' ')
            .substring(0, 22);

        svg += `
            <g>

                <text
                    x="0"
                    y="${y + 20}"
                    class="report-chart-label"
                >
                    ${safe(displayStatus)}
                </text>

                <rect
                    x="${barX}"
                    y="${y}"
                    width="${barWidth}"
                    height="22"
                    rx="6"
                    class="report-chart-track"
                />

                <rect
                    x="${barX}"
                    y="${y}"
                    width="${width}"
                    height="22"
                    rx="6"
                    class="report-chart-bar"
                />

                <text
                    x="${barX + barWidth + 12}"
                    y="${y + 17}"
                    class="report-chart-value"
                >
                    ${formatNumber(count)}
                </text>

            </g>
        `;
    });

    svg += '</svg>';

    container.innerHTML = svg;
}

// ===============================================
// ORDERS TREND GRAPH
// ===============================================

function renderOrdersTrend(id, orders) {

    const container = document.getElementById(id);

    if (!container) return;

    const datedOrders = orders
        .map(order => ({
            order,
            date: dateOf(order)
        }))
        .filter(item => item.date);

    if (!datedOrders.length) {

        container.innerHTML = `
            <div class="report-chart-empty">
                No dated orders available.
            </div>
        `;

        return;
    }

    // Group orders by day
    const groups = {};

    datedOrders.forEach(item => {

        const key = getDateKey(item.date);

        groups[key] = (groups[key] || 0) + 1;
    });

    const entries = Object.entries(groups)
        .sort((a, b) => a[0].localeCompare(b[0]));

    // Limit visual overcrowding
    const visibleEntries = entries.length > 30
        ? entries.slice(-30)
        : entries;

    const values = visibleEntries.map(item => item[1]);

    const maxValue = Math.max(...values, 1);

    const width = 800;
    const height = 300;

    const paddingLeft = 55;
    const paddingRight = 25;
    const paddingTop = 25;
    const paddingBottom = 45;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const points = visibleEntries.map((entry, index) => {

        const x = visibleEntries.length === 1
            ? paddingLeft + chartWidth / 2
            : paddingLeft +
              (index / (visibleEntries.length - 1)) * chartWidth;

        const y = paddingTop +
            chartHeight -
            (entry[1] / maxValue) * chartHeight;

        return {
            x,
            y,
            value: entry[1],
            date: entry[0]
        };
    });

    const linePath = points
        .map((point, index) =>
            `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
        )
        .join(' ');

    const areaPath = `
        ${linePath}
        L ${points[points.length - 1].x} ${paddingTop + chartHeight}
        L ${points[0].x} ${paddingTop + chartHeight}
        Z
    `;

    let svg = `
        <svg
            viewBox="0 0 ${width} ${height}"
            class="report-svg-chart report-trend-chart"
            role="img"
            aria-label="Orders over time"
        >
    `;

    // Horizontal grid lines
    for (let i = 0; i <= 4; i++) {

        const y = paddingTop + (chartHeight / 4) * i;

        const value = Math.round(
            maxValue - (maxValue / 4) * i
        );

        svg += `
            <line
                x1="${paddingLeft}"
                y1="${y}"
                x2="${width - paddingRight}"
                y2="${y}"
                class="report-chart-grid"
            />

            <text
                x="${paddingLeft - 10}"
                y="${y + 4}"
                text-anchor="end"
                class="report-chart-axis-label"
            >
                ${value}
            </text>
        `;
    }

    // Filled area
    svg += `
        <path
            d="${areaPath}"
            class="report-chart-area"
        />
    `;

    // Line
    svg += `
        <path
            d="${linePath}"
            class="report-chart-line"
        />
    `;

    // Points
    points.forEach(point => {

        svg += `
            <circle
                cx="${point.x}"
                cy="${point.y}"
                r="4"
                class="report-chart-point"
            >
                <title>
                    ${safe(point.date)}: ${point.value} orders
                </title>
            </circle>
        `;
    });

    // X axis labels
    const labelStep = Math.max(
        1,
        Math.ceil(points.length / 7)
    );

    points.forEach((point, index) => {

        if (
            index % labelStep === 0 ||
            index === points.length - 1
        ) {

            const date = new Date(point.date + 'T00:00:00');

            svg += `
                <text
                    x="${point.x}"
                    y="${height - 12}"
                    text-anchor="middle"
                    class="report-chart-axis-label"
                >
                    ${safe(getDateLabel(date))}
                </text>
            `;
        }
    });

    svg += '</svg>';

    container.innerHTML = svg;
}

// ===============================================
// SUPPLIER PERFORMANCE
// ===============================================

function renderSuppliers(orders) {

    const body = document.getElementById(
        'supplier-report-body'
    );

    if (!body) return;

    const groups = new Map();

    orders.forEach(order => {

        const supplierName = getSupplierName(order);

        if (!supplierName) return;

        const key = String(supplierName);

        if (!groups.has(key)) {

            groups.set(key, {
                total: 0,
                completed: 0,
                processing: 0,
                failed: 0
            });
        }

        const group = groups.get(key);

        group.total++;

        const status = statusOf(order);

        if (['completed', 'complete'].includes(status)) {
            group.completed++;
        }

        if (['processing', 'in_progress'].includes(status)) {
            group.processing++;
        }

        if (['failed', 'error'].includes(status)) {
            group.failed++;
        }
    });

    if (!groups.size) {

        body.innerHTML = `
            <tr>
                <td colspan="5" class="text-center">
                    No supplier-linked orders were returned.
                </td>
            </tr>
        `;

        return;
    }

    const sorted = [...groups.entries()]
        .sort((a, b) => b[1].total - a[1].total);

    body.innerHTML = sorted.map(([name, group]) => {

        const completionRate = group.total
            ? (group.completed / group.total) * 100
            : 0;

        return `
            <tr>

                <td class="supplier-name-cell">
                    ${safe(name)}
                </td>

                <td>
                    ${formatNumber(group.total)}
                </td>

                <td>
                    ${formatNumber(group.completed)}
                </td>

                <td>
                    ${completionRate.toFixed(1)}%
                </td>

                <td>
                    <div class="supplier-progress">

                        <div
                            class="supplier-progress__fill"
                            style="width:${completionRate}%"
                        ></div>

                    </div>
                </td>

            </tr>
        `;
    }).join('');
}

// ===============================================
// CSV EXPORT
// ===============================================

function exportCsv() {

    const orders = filtered.orders || [];
    const payments = filtered.payments || [];

    const approvedPayments = payments.filter(
        payment => statusOf(payment) === 'approved'
    );

    const revenue = approvedPayments.reduce(
        (total, payment) => total + getPaymentAmount(payment),
        0
    );

    const rows = [];

    // Summary
    rows.push([
        'SMMMARIA REPORT',
        new Date().toISOString()
    ]);

    rows.push([]);

    rows.push(['REPORT SUMMARY']);
    rows.push(['Registered users', dataset.users.length]);
    rows.push(['Orders in range', orders.length]);
    rows.push(['Approved payment total', revenue]);

    rows.push([
        'Pending / processing orders',
        orders.filter(order =>
            ['pending', 'processing', 'in_progress']
                .includes(statusOf(order))
        ).length
    ]);

    rows.push([]);

    // Orders
    rows.push(['ORDERS']);

    rows.push([
        'Order ID',
        'User ID',
        'Service ID',
        'Supplier',
        'Link',
        'Quantity',
        'Charge',
        'Status',
        'Created At'
    ]);

    orders.forEach(order => {

        rows.push([
            order.id || '',
            order.userId || order.user_id || '',
            order.serviceId || order.service_id || '',
            getSupplierName(order),
            order.link || '',
            order.quantity || 0,
            getOrderAmount(order),
            order.status || '',
            order.createdAt || order.created_at || ''
        ]);
    });

    rows.push([]);

    // Payments
    rows.push(['PAYMENTS']);

    rows.push([
        'Payment ID',
        'User ID',
        'Amount',
        'Status',
        'Method',
        'Created At'
    ]);

    payments.forEach(payment => {

        rows.push([
            payment.id || '',
            payment.userId || payment.user_id || '',
            getPaymentAmount(payment),
            payment.status || '',
            payment.method || payment.paymentMethod || '',
            payment.createdAt || payment.created_at || ''
        ]);
    });

    const csv = rows.map(row =>
        row.map(escapeCSV).join(',')
    ).join('\r\n');

    const blob = new Blob(
        ['\uFEFF', csv],
        {
            type: 'text/csv;charset=utf-8'
        }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
        `smmmaria-report-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

    showToast('Report exported successfully.', 'success');
}
