const API_BASE_URL = 'http://localhost:5211/api';
let allPurchases = [];
let allVendors = [];
let vendorPartsCache = {};

function getToken() { return localStorage.getItem('token'); }
function authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` };
}
function escHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showAlert(msg, type = 'success') {
    const box = document.getElementById('alertBox');
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, 5000);
}

function showModalAlert(msg, type = 'error') {
    const box = document.getElementById('modalAlert');
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
}

function clearModalAlert() {
    document.getElementById('modalAlert').style.display = 'none';
}

// ── Load Data ─────────────────────────────────────────────
async function loadAll() {
    await Promise.all([loadPurchases(), loadVendors()]);
}

async function loadPurchases() {
    try {
        const res = await fetch(`${API_BASE_URL}/purchase`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allPurchases = await res.json();
        updateStats();
        renderTable();
    } catch {
        document.getElementById('loadingSpinner').textContent = 'Failed to load purchases. Is the backend running?';
    }
}

async function loadVendors() {
    try {
        const res = await fetch(`${API_BASE_URL}/vendors`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) return;
        allVendors = await res.json();
        const sel = document.getElementById('selectVendor');
        sel.innerHTML = '<option value="">\u2014 Select Vendor \u2014</option>';
        allVendors.forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.id;
            opt.textContent = `${v.name} (${v.category})`;
            sel.appendChild(opt);
        });
    } catch {}
}

function updateStats() {
    document.getElementById('statTotal').textContent = allPurchases.length;
    const total = allPurchases.reduce((s, p) => s + (p.totalAmount || 0), 0);
    document.getElementById('statSpent').textContent = 'Rs. ' + total.toLocaleString('en-NP', {minimumFractionDigits:2});

    const now = new Date();
    const thisMonth = allPurchases.filter(p => {
        const d = new Date(p.purchaseDate);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const monthTotal = thisMonth.reduce((s, p) => s + (p.totalAmount || 0), 0);
    document.getElementById('statMonth').textContent = 'Rs. ' + monthTotal.toLocaleString('en-NP', {minimumFractionDigits:2});
}

let currentPage = 1;
const pageSize = 7;

function renderTable() {
    document.getElementById('loadingSpinner').style.display = 'none';
    if (allPurchases.length === 0) {
        document.getElementById('purchasesTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('purchasesTable').style.display = 'table';

    currentPage = 1;
    renderPurchaseInvoicesPage();
}

function renderPurchaseInvoicesPage() {
    const tbody = document.getElementById('purchasesTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const sorted = [...allPurchases].sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate));
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, sorted.length);
    const pageItems = sorted.slice(startIndex, endIndex);

    pageItems.forEach(p => {
        const vendor = allVendors.find(v => v.id === p.vendorId);
        const vendorName = vendor ? vendor.name : `Vendor #${p.vendorId}`;
        const date = new Date(p.purchaseDate).toLocaleDateString('en-NP', { year:'numeric', month:'short', day:'numeric' });
        const itemCount = p.items ? p.items.length : 0;
        const status = p.status || 'Completed';

        let statusClass = 'status-confirmed';
        if (status.toLowerCase().includes('pending')) statusClass = 'status-pending';
        if (status.toLowerCase().includes('cancel')) statusClass = 'status-cancelled';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${p.id}</td>
            <td>${date}</td>
            <td>${escHtml(vendorName)}</td>
            <td>${itemCount} item${itemCount !== 1 ? 's' : ''}</td>
            <td><strong>Rs. ${Number(p.totalAmount).toLocaleString('en-NP', {minimumFractionDigits:2})}</strong></td>
            <td><span class="status-badge ${statusClass}">${escHtml(status)}</span></td>
            <td>
                <div class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="viewDetail(${p.id})">View</button>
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

    const totalItems = allPurchases.length;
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
            Showing <strong>${startNum}-${endNum}</strong> of <strong>${totalItems}</strong> purchase invoices
        </div>
        <div class="pagination-btn-group">
            <button class="pagination-btn" id="prevPageBtn" ${currentPage === 1 ? 'disabled' : ''}>Previous</button>
            <button class="pagination-btn" id="nextPageBtn" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
        </div>
    `;

    document.getElementById('prevPageBtn').onclick = () => {
        if (currentPage > 1) {
            currentPage--;
            renderPurchaseInvoicesPage();
        }
    };

    document.getElementById('nextPageBtn').onclick = () => {
        if (currentPage < totalPages) {
            currentPage++;
            renderPurchaseInvoicesPage();
        }
    };
}

// ── New Purchase Modal ────────────────────────────────────
function openNewPurchaseModal() {
    document.getElementById('purchaseForm').reset();
    document.getElementById('lineItems').innerHTML = '';
    document.getElementById('lineItemsHint').style.display = 'block';
    updateTotalPreview();
    clearModalAlert();
    document.getElementById('purchaseModal').classList.add('show');
}

function closePurchaseModal() {
    document.getElementById('purchaseModal').classList.remove('show');
}

async function loadVendorPartsForSelect() {
    const vendorId = document.getElementById('selectVendor').value;
    document.getElementById('lineItems').innerHTML = '';
    updateTotalPreview();

    if (!vendorId) {
        document.getElementById('lineItemsHint').style.display = 'block';
        return;
    }

    document.getElementById('lineItemsHint').textContent = 'Loading vendor parts\u2026';
    document.getElementById('lineItemsHint').style.display = 'block';

    if (!vendorPartsCache[vendorId]) {
        try {
            const res = await fetch(`${API_BASE_URL}/vendors/${vendorId}/parts`, {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            const parts = res.ok ? await res.json() : [];
            vendorPartsCache[vendorId] = parts;
        } catch {
            vendorPartsCache[vendorId] = [];
        }
    }

    document.getElementById('lineItemsHint').style.display = 'none';
    addLineItem();
}

function addLineItem() {
    const vendorId = document.getElementById('selectVendor').value;
    if (!vendorId) {
        showModalAlert('Please select a vendor first.', 'error');
        return;
    }

    const parts = vendorPartsCache[vendorId] || [];
    const container = document.getElementById('lineItems');

    const row = document.createElement('div');
    row.className = 'line-item-row';
    row.style.cssText = 'display:grid;grid-template-columns:1fr 90px 120px 32px;gap:8px;margin-bottom:10px;align-items:end;';
    row.innerHTML = `
        <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px;color:#666;">Part *</label>
            <select class="li-part" required onchange="updateLineTotal(this)">
                <option value="">\u2014 Select Part \u2014</option>
                ${parts.map(p => `<option value="${p.id}" data-price="${p.price}">${escHtml(p.name)} (Rs.${Number(p.price).toFixed(2)})</option>`).join('')}
            </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px;color:#666;">Qty *</label>
            <input type="number" class="li-qty" placeholder="1" min="1" value="1" required oninput="updateTotalPreview()">
        </div>
        <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:12px;color:#666;">Unit Price (Rs.) *</label>
            <input type="number" class="li-price" placeholder="0.00" min="0" step="0.01" required oninput="updateTotalPreview()">
        </div>
        <button type="button" onclick="removeLineItem(this)" style="background:transparent;border:1px solid rgba(239,68,68,0.3);color:#ef4444;border-radius:6px;padding:8px;cursor:pointer;height:42px;margin-top:auto;">\u2715</button>
    `;
    container.appendChild(row);
}

function removeLineItem(btn) {
    btn.closest('.line-item-row').remove();
    updateTotalPreview();
}

function updateLineTotal(select) {
    const row = select.closest('.line-item-row');
    const price = select.selectedOptions[0]?.dataset.price || '';
    row.querySelector('.li-price').value = price;
    updateTotalPreview();
}

function updateTotalPreview() {
    const rows = document.querySelectorAll('.line-item-row');
    let total = 0;
    rows.forEach(row => {
        const qty = parseFloat(row.querySelector('.li-qty').value) || 0;
        const price = parseFloat(row.querySelector('.li-price').value) || 0;
        total += qty * price;
    });
    document.getElementById('totalPreview').textContent = 'Rs. ' + total.toLocaleString('en-NP', {minimumFractionDigits:2});
}

async function submitPurchase(e) {
    e.preventDefault();
    clearModalAlert();

    const vendorId = parseInt(document.getElementById('selectVendor').value);
    const rows = document.querySelectorAll('.line-item-row');

    if (rows.length === 0) {
        showModalAlert('Add at least one line item.', 'error');
        return;
    }

    const items = [];
    let valid = true;
    rows.forEach(row => {
        const partId = parseInt(row.querySelector('.li-part').value);
        const qty = parseInt(row.querySelector('.li-qty').value);
        const price = parseFloat(row.querySelector('.li-price').value);
        if (!partId || !qty || isNaN(price)) { valid = false; return; }
        items.push({ vehiclePartId: partId, quantity: qty, unitPrice: price });
    });

    if (!valid) {
        showModalAlert('Please fill all item fields correctly.', 'error');
        return;
    }

    const payload = { vendorId, items };
    const btn = document.getElementById('submitPurchaseBtn');
    btn.disabled = true;
    btn.textContent = 'Creating\u2026';

    try {
        const res = await fetch(`${API_BASE_URL}/purchase`, {
            method: 'POST', headers: authHeaders(), body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { showModalAlert(data.message || `Error ${res.status}`); return; }
        closePurchaseModal();
        showAlert(data.message || 'Purchase created successfully!', 'success');
        await loadPurchases();
    } catch {
        showModalAlert('Network error. Make sure the backend is running.');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Create Purchase';
    }
}

// ── Detail Modal ──────────────────────────────────────────
async function viewDetail(id) {
    document.getElementById('detailModalTitle').textContent = `Purchase #${id}`;
    document.getElementById('detailModalContent').innerHTML = '<div class="loading-spinner">Loading\u2026</div>';
    document.getElementById('detailModal').classList.add('show');

    try {
        const res = await fetch(`${API_BASE_URL}/purchase/${id}`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        const p = await res.json();
        const vendor = allVendors.find(v => v.id === p.vendorId);
        const vendorName = vendor ? vendor.name : `Vendor #${p.vendorId}`;
        const date = new Date(p.purchaseDate).toLocaleString('en-NP');
        const status = p.status || 'Completed';

        let html = `
            <div class="profile-card" style="max-width:100%;margin-bottom:16px;">
                <div class="profile-field">
                    <span class="field-label">Purchase ID</span>
                    <span class="field-value">#${p.id}</span>
                </div>
                <div class="profile-field">
                    <span class="field-label">Date</span>
                    <span class="field-value">${date}</span>
                </div>
                <div class="profile-field">
                    <span class="field-label">Vendor</span>
                    <span class="field-value">${escHtml(vendorName)}</span>
                </div>
                <div class="profile-field">
                    <span class="field-label">Status</span>
                    <span class="field-value">${escHtml(status)}</span>
                </div>
                <div class="profile-field">
                    <span class="field-label">Total Amount</span>
                    <span class="field-value" style="color:#22d3ee;font-weight:700;">
                        Rs. ${Number(p.totalAmount).toLocaleString('en-NP', {minimumFractionDigits:2})}
                    </span>
                </div>
            </div>`;

        if (p.items && p.items.length > 0) {
            html += '<h3 style="font-size:14px;color:#a3a3a3;margin-bottom:10px;text-transform:uppercase;letter-spacing:.5px;">Line Items</h3>';
            html += '<div class="data-table-container"><table class="data-table"><thead><tr><th>Part ID</th><th>Quantity</th><th>Unit Price</th><th>Subtotal</th></tr></thead><tbody>';
            p.items.forEach(item => {
                const sub = (item.quantity || 0) * (item.unitPrice || 0);
                html += `<tr>
                    <td>#${item.vehiclePartId || item.partId || '\u2014'}</td>
                    <td>${item.quantity}</td>
                    <td>Rs. ${Number(item.unitPrice).toLocaleString('en-NP', {minimumFractionDigits:2})}</td>
                    <td><strong>Rs. ${sub.toLocaleString('en-NP', {minimumFractionDigits:2})}</strong></td>
                </tr>`;
            });
            html += '</tbody></table></div>';
        }

        document.getElementById('detailModalContent').innerHTML = html;
    } catch {
        document.getElementById('detailModalContent').innerHTML =
            '<div class="alert-box alert-error" style="display:block;">Failed to load purchase details.</div>';
    }
}

function closeDetailModal() {
    document.getElementById('detailModal').classList.remove('show');
}

// Close on overlay click
document.getElementById('purchaseModal').addEventListener('click', function(e) { if (e.target === this) closePurchaseModal(); });
document.getElementById('detailModal').addEventListener('click', function(e) { if (e.target === this) closeDetailModal(); });

loadAll();
