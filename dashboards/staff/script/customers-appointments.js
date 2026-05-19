const API_BASE_URL = 'http://localhost:5211/api';
let allAppointments = [];
let availableParts = [];
let serviceCart = []; // [{ id, name, price, stock, quantity }]
let activeAppointment = null;

function getToken() {
    return localStorage.getItem('token');
}

function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
    };
}

function showAlert(msg, type = 'success') {
    const box = document.getElementById('alertBox');
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, 5000);
}

function showModalAlert(alertId, msg, type = 'error') {
    const box = document.getElementById(alertId);
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
}

function clearModalAlert(alertId) {
    const box = document.getElementById(alertId);
    box.style.display = 'none';
}

function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Load all appointments
async function loadAppointments() {
    try {
        const res = await fetch(`${API_BASE_URL}/Staff/appointments`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allAppointments = await res.json();
        filterAppointments();
    } catch (err) {
        document.getElementById('loadingSpinner').textContent = 'Failed to load appointments. Is the backend running?';
    }
}

// Filter and render appointments
function filterAppointments() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const statusVal = document.getElementById('statusFilter').value;

    const filtered = allAppointments.filter(a => {
        const matchesSearch =
            a.customerName.toLowerCase().includes(search) ||
            (a.customerEmail || '').toLowerCase().includes(search) ||
            a.vehicleModel.toLowerCase().includes(search) ||
            a.licensePlate.toLowerCase().includes(search) ||
            (a.description || '').toLowerCase().includes(search);

        const matchesStatus = !statusVal || a.status === statusVal;

        return matchesSearch && matchesStatus;
    });

    document.getElementById('loadingSpinner').style.display = 'none';

    if (filtered.length === 0) {
        document.getElementById('appointmentsTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('appointmentsTable').style.display = 'table';

    const tbody = document.getElementById('appointmentsTableBody');
    tbody.innerHTML = '';

    filtered.forEach(a => {
        const tr = document.createElement('tr');
        const dateText = new Date(a.appointmentDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

        let statusBadgeClass = 'status-pending';
        if (a.status === 'InProgress') statusBadgeClass = 'status-inprogress';
        else if (a.status === 'Completed') statusBadgeClass = 'status-completed';
        else if (a.status === 'Cancelled') statusBadgeClass = 'status-cancelled';

        let actionHtml = '';
        if (a.status === 'Scheduled') {
            actionHtml = `<button class="btn-primary btn-sm" onclick="beginService(${a.id})">Begin Service</button>`;
        } else if (a.status === 'InProgress') {
            actionHtml = `<button class="btn-primary btn-sm" onclick="openServiceModal(${a.id})" style="background:#facc15;border-color:#facc15;color:#000;">Conduct Service</button>`;
        } else {
            actionHtml = `<span style="color:#666;font-size:13px;">—</span>`;
        }

        tr.innerHTML = `
            <td>#${a.id}</td>
            <td><strong>${escHtml(a.customerName)}</strong><br><span style="font-size:12px;color:#888;">${escHtml(a.customerEmail)}</span></td>
            <td>${escHtml(a.vehicleModel)}</td>
            <td><code style="background:#222;padding:2px 6px;border-radius:4px;color:#22d3ee;font-size:13px;">${escHtml(a.licensePlate)}</code></td>
            <td>${dateText}</td>
            <td>${escHtml(a.description || '\u2014')}</td>
            <td><span class="status-badge ${statusBadgeClass}">${a.status}</span></td>
            <td><div class="table-actions">${actionHtml}</div></td>
        `;
        tbody.appendChild(tr);
    });
}

// Begin Appointment / Service session
async function beginService(id) {
    if (!confirm('Are you sure you want to begin the service session for this vehicle?')) return;
    try {
        const res = await fetch(`${API_BASE_URL}/Staff/appointments/${id}/begin`, {
            method: 'PUT',
            headers: authHeaders()
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showAlert(data.message || 'Failed to begin service.', 'error');
            return;
        }
        showAlert('Appointment service session started successfully!', 'success');
        await loadAppointments();
    } catch (err) {
        showAlert('Network error. Make sure backend is online.', 'error');
    }
}

// Modal cart selection and inventory fetch
async function openServiceModal(id) {
    activeAppointment = allAppointments.find(a => a.id === id);
    if (!activeAppointment) return;

    // Reset Modal State
    serviceCart = [];
    document.getElementById('partSearchInput').value = '';
    document.getElementById('partSearchResults').style.display = 'none';
    clearModalAlert('serviceModalAlert');
    updateCartUI();

    // Populate Vehicle & Customer headers
    document.getElementById('svcCustomerName').textContent = activeAppointment.customerName;
    document.getElementById('svcLicensePlate').textContent = activeAppointment.licensePlate;
    document.getElementById('svcVehicleModel').textContent = activeAppointment.vehicleModel;

    document.getElementById('serviceModal').classList.add('show');

    // Pre-fetch available parts in inventory
    try {
        const res = await fetch(`${API_BASE_URL}/Parts/available`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (res.ok) {
            availableParts = await res.json();
        }
    } catch (e) {
        console.error('Failed to load available parts', e);
    }
}

function closeServiceModal() {
    document.getElementById('serviceModal').classList.remove('show');
    activeAppointment = null;
}

// Handle part searching and autocomplete dropdown
function handlePartSearch(query) {
    const resultsBox = document.getElementById('partSearchResults');

    // If query is empty, show all available parts (acts as a dropdown menu)
    const matched = !query.trim()
        ? availableParts
        : availableParts.filter(p =>
            p.name.toLowerCase().includes(query.toLowerCase()) ||
            p.category.toLowerCase().includes(query.toLowerCase())
        );

    if (matched.length === 0) {
        resultsBox.innerHTML = '<div style="padding:10px;color:#666;font-size:13px;text-align:center;">No matching parts found</div>';
        resultsBox.style.display = 'block';
        return;
    }

    resultsBox.innerHTML = '';
    matched.forEach(p => {
        const item = document.createElement('div');
        item.className = 'part-search-item';
        item.innerHTML = `
            <div>
                <strong>${escHtml(p.name)}</strong> <span style="color:#888;font-size:11px;">(${escHtml(p.category)})</span>
            </div>
            <div style="font-weight:600;color:#22d3ee;">
                $${p.price.toFixed(2)} | Stock: ${p.stockQuantity}
            </div>
        `;
        item.onclick = () => addPartToCart(p);
        resultsBox.appendChild(item);
    });

    resultsBox.style.display = 'block';
}

function handlePartFocus() {
    const query = document.getElementById('partSearchInput').value;
    handlePartSearch(query);
}

function togglePartDropdown(event) {
    event.stopPropagation();
    const resultsBox = document.getElementById('partSearchResults');
    const isShown = resultsBox.style.display === 'block';
    if (isShown) {
        resultsBox.style.display = 'none';
    } else {
        document.getElementById('partSearchInput').focus();
        const query = document.getElementById('partSearchInput').value;
        handlePartSearch(query);
    }
}

// Add part to the service session cart
function addPartToCart(part) {
    document.getElementById('partSearchResults').style.display = 'none';
    document.getElementById('partSearchInput').value = '';

    const existing = serviceCart.find(item => item.id === part.id);
    if (existing) {
        if (existing.quantity >= part.stockQuantity) {
            showModalAlert('serviceModalAlert', `Only ${part.stockQuantity} units of ${part.name} available in stock.`);
            return;
        }
        existing.quantity += 1;
    } else {
        serviceCart.push({
            id: part.id,
            name: part.name,
            price: part.price,
            stock: part.stockQuantity,
            quantity: 1
        });
    }
    clearModalAlert('serviceModalAlert');
    updateCartUI();
}

// Update Cart UI
function updateCartUI() {
    const cartBox = document.getElementById('cartList');
    const emptyText = document.getElementById('emptyCartText');

    if (serviceCart.length === 0) {
        cartBox.innerHTML = '';
        cartBox.appendChild(emptyText);
        emptyText.style.display = 'block';
        return;
    }

    emptyText.style.display = 'none';
    cartBox.innerHTML = '';

    serviceCart.forEach(item => {
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <div class="cart-item-details">
                <span class="cart-item-name">${escHtml(item.name)}</span>
                <span class="cart-item-meta">$${item.price.toFixed(2)} each | Stock: ${item.stock}</span>
            </div>
            <div class="cart-item-actions">
                <input type="number" class="cart-item-qty" min="1" max="${item.stock}" value="${item.quantity}" onchange="changeCartQty(${item.id}, this.value)">
                <button class="btn-remove" onclick="removeCartItem(${item.id})">Remove</button>
            </div>
        `;
        cartBox.appendChild(div);
    });
}

function changeCartQty(id, qty) {
    const qtyVal = parseInt(qty);
    const item = serviceCart.find(i => i.id === id);
    if (!item) return;

    if (isNaN(qtyVal) || qtyVal < 1) {
        item.quantity = 1;
    } else if (qtyVal > item.stock) {
        showModalAlert('serviceModalAlert', `Cannot exceed available stock of ${item.stock} for ${item.name}.`);
        item.quantity = item.stock;
    } else {
        item.quantity = qtyVal;
        clearModalAlert('serviceModalAlert');
    }
    updateCartUI();
}

function removeCartItem(id) {
    serviceCart = serviceCart.filter(item => item.id !== id);
    clearModalAlert('serviceModalAlert');
    updateCartUI();
}

// End Service: submit parts list, generate invoice (optionally email it)
async function submitServiceEnd(sendInvoiceEmail = false) {
    if (!activeAppointment) return;

    const payload = {
        items: serviceCart.map(item => ({
            partId: item.id,
            quantity: item.quantity
        })),
        isPaid: document.getElementById('svcPaymentStatus').value === 'true',
        sendInvoiceEmail: !!sendInvoiceEmail
    };

    const submitBtn = document.getElementById('serviceSubmitBtn');
    const submitEmailBtn = document.getElementById('serviceSubmitEmailBtn');
    const clickedBtn = sendInvoiceEmail ? submitEmailBtn : submitBtn;

    const originalSubmitText = submitBtn ? submitBtn.textContent : '';
    const originalSubmitEmailText = submitEmailBtn ? submitEmailBtn.textContent : '';

    if (submitBtn) submitBtn.disabled = true;
    if (submitEmailBtn) submitEmailBtn.disabled = true;
    if (clickedBtn) clickedBtn.textContent = sendInvoiceEmail ? 'Generating & Sending…' : 'Generating Invoice…';
    clearModalAlert('serviceModalAlert');

    try {
        const res = await fetch(`${API_BASE_URL}/Staff/appointments/${activeAppointment.id}/end`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showModalAlert('serviceModalAlert', data.message || `Error ${res.status}`);
            return;
        }
        closeServiceModal();
        showAlert(sendInvoiceEmail ? 'Service ended successfully, invoice generated and email sent!' : 'Service ended successfully and invoice generated!', 'success');

        // Show Invoice Receipt Modal
        openInvoiceModal(data.invoice);

        // Reload Table
        await loadAppointments();
    } catch (err) {
        showModalAlert('serviceModalAlert', 'Network error. Check backend connection.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalSubmitText || 'Complete Service & Generate Invoice';
        }
        if (submitEmailBtn) {
            submitEmailBtn.disabled = false;
            submitEmailBtn.textContent = originalSubmitEmailText || 'Send Mail Now';
        }
    }
}

// Invoice details rendering
function openInvoiceModal(invoice) {
    const billBox = document.getElementById('invoiceBillContent');
    const dateStr = new Date(invoice.saleDate).toLocaleString();

    // Items breakdown (contains physical inventory parts only now)
    let itemsHtml = '';
    invoice.items.forEach(item => {
        const totalLine = item.salePrice * item.quantity;
        itemsHtml += `
            <tr>
                <td>${escHtml(item.partName)}</td>
                <td style="text-align: center;">${item.quantity}</td>
                <td style="text-align: right;">Rs. ${item.salePrice.toLocaleString()}</td>
                <td style="text-align: right; font-weight: 500;">Rs. ${totalLine.toLocaleString()}</td>
            </tr>
        `;
    });

    const serviceChargeAmount = 4000.00;
    const partsSubtotal = invoice.totalAmount - serviceChargeAmount;

    billBox.innerHTML = `
        <div class="invoice-header">
            <div class="invoice-title">PARTS PASAL SERVICE CENTER</div>
            <div style="font-size: 13px; color: #aaa; margin-top: 2px;">Receipt & Billing Statement</div>
            <div class="invoice-meta">Date: ${dateStr} | Invoice ID: #${invoice.id}</div>
        </div>
        <div class="invoice-grid">
            <div class="invoice-row">
                <span class="invoice-label">Customer ID:</span>
                <span class="invoice-value">#${invoice.customerId}</span>
            </div>
            <div class="invoice-row">
                <span class="invoice-label">Served By:</span>
                <span class="invoice-value">Staff #${invoice.staffId}</span>
            </div>
            <div class="invoice-row">
                <span class="invoice-label">Payment Status:</span>
                <span class="invoice-value" style="font-weight: 700; color: ${invoice.isPaid ? '#10b981' : '#ef4444'}; text-transform: uppercase;">
                    ${invoice.isPaid ? 'Paid' : 'Credit'}
                </span>
            </div>
        </div>
        <table class="invoice-table">
            <thead>
                <tr>
                    <th>Item Description</th>
                    <th style="text-align: center; width: 60px;">Qty</th>
                    <th style="text-align: right; width: 100px;">Rate</th>
                    <th style="text-align: right; width: 100px;">Total</th>
                </tr>
            </thead>
            <tbody>
                ${itemsHtml || '<tr><td colspan="4" style="text-align:center;color:#666;padding:12px 0;">No parts used in service</td></tr>'}
            </tbody>
        </table>
        <div class="invoice-summary">
            <div class="summary-row">
                <span class="summary-label">Parts Subtotal:</span>
                <span class="summary-val">Rs. ${partsSubtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row">
                <span class="summary-label">Service Charge:</span>
                <span class="summary-val">Rs. ${serviceChargeAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row" style="border-top: 1px solid #222; padding-top: 4px; margin-top: 4px;">
                <span class="summary-label" style="font-weight: 500;">Total Amount:</span>
                <span class="summary-val" style="font-weight: 500;">Rs. ${invoice.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row" style="color: #22c55e;">
                <span class="summary-label" style="color: #22c55e;">Loyalty Discount (10%):</span>
                <span class="summary-val">-$${invoice.discountAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div class="summary-row" style="border-top: 1px solid #333; padding-top: 8px; margin-top: 4px; font-size: 15px; color: #22d3ee;">
                <span class="summary-label" style="color: #22d3ee; font-weight: 600;">Grand Total:</span>
                <span class="summary-val" style="color: #22d3ee; font-weight: 600;">Rs. ${invoice.finalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
        </div>
        <div style="text-align: center; font-size: 11px; color: #666; margin-top: 24px; border-top: 1px dashed #222; padding-top: 16px;">
            Thank you for choosing Parts Pasal!<br>Drive safe and visit us again.
        </div>
    `;

    document.getElementById('invoiceModal').classList.add('show');
}

function closeInvoiceModal() {
    document.getElementById('invoiceModal').classList.remove('show');
}

// Close modals when clicking overlay
document.getElementById('serviceModal').addEventListener('click', function (e) {
    if (e.target === this) closeServiceModal();
});
document.getElementById('invoiceModal').addEventListener('click', function (e) {
    if (e.target === this) closeInvoiceModal();
});

// Hide dropdown when clicking outside
document.addEventListener('click', function (e) {
    const results = document.getElementById('partSearchResults');
    const searchInput = document.getElementById('partSearchInput');
    const dropdownArrow = document.getElementById('partDropdownArrow');

    if (results && e.target !== results && e.target !== searchInput &&
        !results.contains(e.target) && (!dropdownArrow || !dropdownArrow.contains(e.target))) {
        results.style.display = 'none';
    }
});

// Initialize Page
loadAppointments();
