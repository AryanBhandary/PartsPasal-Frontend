const API_BASE_URL = 'http://localhost:5211/api';
const token = localStorage.getItem('token');

function showAlert(message, type, duration = 5000) {
    const box = document.getElementById('alertBox');
    if (!box) return;
    box.textContent = message;
    box.className = 'alert-box alert-' + type;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, duration);
}

let salesInvoicesCache = [];

async function loadSalesInvoices() {
    const loadingState = document.getElementById('loadingState');
    const tableContainer = document.getElementById('invoicesTableContainer');
    const emptyState = document.getElementById('emptyState');
    const statsRow = document.getElementById('statsRow');

    loadingState.style.display = 'block';
    if (tableContainer) tableContainer.style.display = 'none';
    if (emptyState) emptyState.style.display = 'none';
    if (statsRow) statsRow.style.display = 'none';

    try {
        const response = await fetch(`${API_BASE_URL}/sales`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Failed to load sales invoices.');

        salesInvoicesCache = await response.json();
        loadingState.style.display = 'none';

        if (salesInvoicesCache.length === 0) {
            emptyState.style.display = 'block';
            return;
        }

        // Render stats
        let totalRevenue = 0;
        let outstandingCredit = 0;
        let totalCount = salesInvoicesCache.length;

        salesInvoicesCache.forEach(inv => {
            if (inv.isPaid) {
                totalRevenue += inv.finalAmount;
            } else {
                outstandingCredit += inv.finalAmount;
            }
        });

        document.getElementById('statTotalCount').textContent = totalCount;
        document.getElementById('statRevenue').textContent = 'Rs. ' + totalRevenue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
        document.getElementById('statCredit').textContent = 'Rs. ' + outstandingCredit.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
        statsRow.style.display = 'grid';

        // Render table
        tableContainer.style.display = 'block';
        currentPage = 1;
        renderSalesInvoicesPage();

    } catch (error) {
        loadingState.style.display = 'none';
        showAlert(error.message || 'Network error.', 'error');
    }
}

let currentPage = 1;
const pageSize = 7;

function renderSalesInvoicesPage() {
    const tbody = document.getElementById('invoicesBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, salesInvoicesCache.length);
    const pageItems = salesInvoicesCache.slice(startIndex, endIndex);

    pageItems.forEach(inv => {
        const tr = document.createElement('tr');
        
        let itemsHtml = '—';
        if (inv.items && inv.items.length > 0) {
            itemsHtml = inv.items.map(item => 
                `<span style="display:block; margin-bottom:2px;">
                    <strong>${item.partName}</strong> (x${item.quantity})
                </span>`
            ).join('');
        }

        const dateStr = new Date(inv.saleDate).toLocaleString();
        const statusClass = inv.isPaid ? 'status-confirmed' : 'status-cancelled';
        const statusLabel = inv.isPaid ? 'Paid' : 'Credit';

        const actionBtn = !inv.isPaid 
            ? `<button class="btn-primary btn-sm" onclick="markInvoicePaid(${inv.id})">Mark Paid</button>`
            : '';

        tr.innerHTML = `
            <td>#${inv.id}</td>
            <td>#${inv.customerId}</td>
            <td>${dateStr}</td>
            <td style="max-width: 250px; line-height: 1.4;">${itemsHtml}</td>
            <td>Rs. ${inv.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            <td>Rs. ${inv.discountAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            <td><strong>Rs. ${inv.finalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</strong></td>
            <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
            <td>
                <div class="table-actions" style="gap: 8px;">
                    <button class="btn-secondary btn-sm" onclick="viewInvoiceDetails(${inv.id})">View</button>
                    ${actionBtn}
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    renderPaginationControls();
}

function renderPaginationControls() {
    const container = document.getElementById('paginationControls');
    if (!container) return;

    const totalItems = salesInvoicesCache.length;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;

    if (totalItems === 0) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'flex';
    container.className = 'pagination-container';

    const startNum = (currentPage - 1) * pageSize + 1;
    const endNum = Math.min(currentPage * pageSize, totalItems);

    container.innerHTML = `
        <div class="pagination-info">
            Showing <strong>${startNum}-${endNum}</strong> of <strong>${totalItems}</strong> invoices
        </div>
        <div class="pagination-btn-group">
            <button class="pagination-btn" id="prevPageBtn" ${currentPage === 1 ? 'disabled' : ''}>Previous</button>
            <button class="pagination-btn" id="nextPageBtn" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
        </div>
    `;

    document.getElementById('prevPageBtn').onclick = () => {
        if (currentPage > 1) {
            currentPage--;
            renderSalesInvoicesPage();
        }
    };

    document.getElementById('nextPageBtn').onclick = () => {
        if (currentPage < totalPages) {
            currentPage++;
            renderSalesInvoicesPage();
        }
    };
}

async function markInvoicePaid(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/sales/${id}/pay`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (response.ok) {
            showAlert(data.message || 'Invoice marked as paid successfully.', 'success');
            loadSalesInvoices();
        } else {
            showAlert(data.message || 'Failed to update invoice.', 'error');
        }
    } catch (error) {
        showAlert('Network error. Make sure the backend is running.', 'error');
    }
}

function viewInvoiceDetails(id) {
    const invoice = salesInvoicesCache.find(x => x.id === id);
    if (!invoice) return;

    const billBox = document.getElementById('invoiceBillContent');
    const dateStr = new Date(invoice.saleDate).toLocaleString();

    let itemsHtml = '';
    if (invoice.items && invoice.items.length > 0) {
        invoice.items.forEach(item => {
            const totalLine = item.salePrice * item.quantity;
            itemsHtml += `
                <tr>
                    <td>${item.partName}</td>
                    <td style="text-align: center;">${item.quantity}</td>
                    <td style="text-align: right;">Rs. ${item.salePrice.toLocaleString()}</td>
                    <td style="text-align: right; font-weight: 500;">Rs. ${totalLine.toLocaleString()}</td>
                </tr>
            `;
        });
    }

    billBox.innerHTML = `
        <div class="invoice-header" style="text-align: center; border-bottom: 1px dashed #333; padding-bottom: 16px; margin-bottom: 16px;">
            <div class="invoice-title" style="font-size: 18px; font-weight: 700; color: #22d3ee; letter-spacing: 0.5px;">PARTS PASAL SERVICE CENTER</div>
            <div style="font-size: 13px; color: #aaa; margin-top: 2px;">Receipt & Billing Statement</div>
            <div class="invoice-meta" style="font-size: 12px; color: #888; margin-top: 4px;">Date: ${dateStr} | Invoice ID: #${invoice.id}</div>
        </div>
        <div class="invoice-grid" style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; border-bottom: 1px dashed #333; padding-bottom: 16px; font-size: 13px;">
            <div class="invoice-row" style="display: flex; justify-content: space-between;">
                <span class="invoice-label" style="color: #888;">Customer ID:</span>
                <span class="invoice-value" style="font-weight: 500;">#${invoice.customerId}</span>
            </div>
            <div class="invoice-row" style="display: flex; justify-content: space-between;">
                <span class="invoice-label" style="color: #888;">Staff ID:</span>
                <span class="invoice-value" style="font-weight: 500;">#${invoice.staffId}</span>
            </div>
            <div class="invoice-row" style="display: flex; justify-content: space-between;">
                <span class="invoice-label" style="color: #888;">Payment Status:</span>
                <span class="invoice-value" style="font-weight: 700; color: ${invoice.isPaid ? '#10b981' : '#ef4444'}; text-transform: uppercase;">
                    ${invoice.isPaid ? 'Paid' : 'Credit'}
                </span>
            </div>
        </div>
        <table class="invoice-table" style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px; border-bottom: 1px dashed #333;">
            <thead>
                <tr>
                    <th style="text-align: left; color: #888; padding: 8px 0; border-bottom: 1px solid #222;">Item Description</th>
                    <th style="text-align: center; width: 60px; color: #888; padding: 8px 0; border-bottom: 1px solid #222;">Qty</th>
                    <th style="text-align: right; width: 100px; color: #888; padding: 8px 0; border-bottom: 1px solid #222;">Rate</th>
                    <th style="text-align: right; width: 100px; color: #888; padding: 8px 0; border-bottom: 1px solid #222;">Total</th>
                </tr>
            </thead>
            <tbody>
                ${itemsHtml || '<tr><td colspan="4" style="text-align:center;color:#666;padding:12px 0;">No items found</td></tr>'}
            </tbody>
        </table>
        <div class="invoice-summary" style="display: flex; flex-direction: column; gap: 8px; align-items: flex-end; font-size: 13px;">
            <div class="summary-row" style="display: flex; gap: 20px; justify-content: space-between; width: 180px;">
                <span class="summary-label" style="color: #888;">Subtotal:</span>
                <span class="summary-val" style="font-weight: 600;">Rs. ${invoice.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row" style="display: flex; gap: 20px; justify-content: space-between; width: 180px; color: #22c55e;">
                <span class="summary-label" style="color: #22c55e;">Discount (10%):</span>
                <span class="summary-val">-${invoice.discountAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row" style="display: flex; gap: 20px; justify-content: space-between; width: 180px; border-top: 1px solid #333; padding-top: 8px; margin-top: 4px; font-size: 15px; color: #22d3ee;">
                <span class="summary-label" style="color: #22d3ee; font-weight: 600;">Grand Total:</span>
                <span class="summary-val" style="color: #22d3ee; font-weight: 600;">Rs. ${invoice.finalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
        </div>
    `;

    document.getElementById('invoiceModal').classList.add('show');
}

function closeInvoiceModal() {
    document.getElementById('invoiceModal').classList.remove('show');
}

// Expose handlers to window object for button onclick access
window.markInvoicePaid = markInvoicePaid;
window.viewInvoiceDetails = viewInvoiceDetails;
window.closeInvoiceModal = closeInvoiceModal;

// Load invoices on page ready
loadSalesInvoices();
