const API_BASE_URL = 'http://localhost:5211/api';

let partsList = [];
let cart = [];
let customersList = [];
let currentStaffId = null;

const elements = {
    partsGrid: document.getElementById('partsGrid'),
    partSearch: document.getElementById('partSearch'),
    customerSelect: document.getElementById('customerSelect'),
    cartItems: document.getElementById('cartItems'),
    subtotalAmount: document.getElementById('subtotalAmount'),
    discountLine: document.getElementById('discountLine'),
    discountAmount: document.getElementById('discountAmount'),
    totalAmount: document.getElementById('totalAmount'),
    btnCheckout: document.getElementById('btnCheckout'),
    isPaidCheck: document.getElementById('isPaidCheck'),
    alertBox: document.getElementById('alertBox'),
    invoiceModal: document.getElementById('invoiceModal'),
    invoiceContent: document.getElementById('invoiceContent')
};

document.addEventListener('DOMContentLoaded', () => {
    initSales();
});

async function initSales() {
    await fetchStaffContext();
    await Promise.all([
        fetchParts(),
        fetchCustomers()
    ]);
    setupEventListeners();
}

function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };
}

function showAlert(message, type = 'error') {
    elements.alertBox.textContent = message;
    elements.alertBox.className = `alert-box alert-${type}`;
    elements.alertBox.style.display = 'block';
    setTimeout(() => {
        elements.alertBox.style.display = 'none';
    }, 5000);
}

async function fetchStaffContext() {
    try {
        const res = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: getAuthHeaders()
        });
        if (res.ok) {
            const user = await res.json();
            currentStaffId = user.id;
        } else {
            showAlert('Failed to authenticate staff context', 'error');
        }
    } catch (err) {
        console.error(err);
    }
}

async function fetchParts() {
    try {
        const res = await fetch(`${API_BASE_URL}/parts/available`, {
            headers: getAuthHeaders()
        });
        if (res.ok) {
            partsList = await res.json();
            renderParts(partsList);
        } else {
            elements.partsGrid.innerHTML = '<div class="empty-state">Failed to load parts</div>';
        }
    } catch (err) {
        elements.partsGrid.innerHTML = '<div class="empty-state">Error loading parts</div>';
    }
}

async function fetchCustomers() {
    try {
        const res = await fetch(`${API_BASE_URL}/Staff/customers`, {
            headers: getAuthHeaders()
        });
        if (res.ok) {
            customersList = await res.json();
            renderCustomers();
        }
    } catch (err) {
        console.error('Failed to load customers', err);
    }
}

function renderCustomers() {
    let options = '<option value="">-- Select Customer --</option>';
    customersList.forEach(c => {
        options += `<option value="${c.id}">${c.name} (${c.email})</option>`;
    });
    elements.customerSelect.innerHTML = options;
}

function renderParts(parts) {
    if (parts.length === 0) {
        elements.partsGrid.innerHTML = '<div style="grid-column: 1/-1; padding: 20px; text-align: center; color: #888;">No parts found.</div>';
        return;
    }

    elements.partsGrid.innerHTML = parts.map(part => `
        <div class="part-item" onclick="addToCart(${part.id})">
            <div class="part-item-category">${part.category}</div>
            <div class="part-item-title">${part.name}</div>
            <div class="part-item-price">$${part.price.toFixed(2)}</div>
            <div class="part-item-stock">${part.stockQuantity} in stock</div>
        </div>
    `).join('');
}

function setupEventListeners() {
    elements.partSearch.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = partsList.filter(p => 
            p.name.toLowerCase().includes(term) || 
            p.category.toLowerCase().includes(term)
        );
        renderParts(filtered);
    });

    elements.customerSelect.addEventListener('change', () => {
        updateCheckoutState();
        renderCart();
    });
    elements.isPaidCheck.addEventListener('change', renderCart);
    elements.btnCheckout.addEventListener('click', handleCheckout);
}

function addToCart(partId) {
    const part = partsList.find(p => p.id === partId);
    if (!part) return;

    const existing = cart.find(item => item.partId === partId);
    if (existing) {
        if (existing.quantity < part.stockQuantity) {
            existing.quantity++;
        } else {
            showAlert(`Cannot add more. Only ${part.stockQuantity} in stock.`, 'info');
        }
    } else {
        cart.push({
            partId: part.id,
            name: part.name,
            price: part.price,
            quantity: 1,
            maxStock: part.stockQuantity
        });
    }
    renderCart();
}

function updateCartQuantity(partId, delta) {
    const item = cart.find(i => i.partId === partId);
    if (!item) return;

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
        cart = cart.filter(i => i.partId !== partId);
    } else if (newQty > item.maxStock) {
        showAlert(`Cannot exceed available stock (${item.maxStock})`, 'info');
    } else {
        item.quantity = newQty;
    }
    renderCart();
}

function removeFromCart(partId) {
    cart = cart.filter(i => i.partId !== partId);
    renderCart();
}

function renderCart() {
    if (cart.length === 0) {
        elements.cartItems.innerHTML = '<div class="empty-cart">Cart is empty</div>';
        elements.subtotalAmount.textContent = '$0.00';
        elements.discountLine.style.display = 'none';
        elements.discountAmount.textContent = '-$0.00';
        elements.totalAmount.textContent = '$0.00';
        updateCheckoutState();
        return;
    }

    elements.cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div class="cart-item-details">
                <span class="cart-item-name">${item.name}</span>
                <span class="cart-item-meta">$${item.price.toFixed(2)} each</span>
            </div>
            <div class="cart-item-actions">
                <button onclick="updateCartQuantity(${item.partId}, -1)" style="background: #222; border: none; color: #fff; width: 24px; height: 24px; border-radius: 4px; cursor: pointer;">-</button>
                <span style="font-size: 14px; width: 20px; text-align: center; color: #fff;">${item.quantity}</span>
                <button onclick="updateCartQuantity(${item.partId}, 1)" style="background: #222; border: none; color: #fff; width: 24px; height: 24px; border-radius: 4px; cursor: pointer;">+</button>
                <button onclick="removeFromCart(${item.partId})" class="btn-remove" style="margin-left: 8px;" title="Remove">✕</button>
            </div>
        </div>
    `).join('');

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    let discount = 0;
    const customerId = elements.customerSelect.value;
    if (customerId) {
        const customer = customersList.find(c => c.id == customerId);
        if (customer) {
            const isLoyal = customer.totalServiceSpent > 5000 || 
                           (elements.isPaidCheck.checked && (customer.totalServiceSpent + subtotal) > 5000);
            if (isLoyal) {
                discount = subtotal * 0.1;
            }
        }
    }

    const total = subtotal - discount;

    elements.subtotalAmount.textContent = `$${subtotal.toFixed(2)}`;
    if (discount > 0) {
        elements.discountLine.style.display = 'flex';
        elements.discountAmount.textContent = `-$${discount.toFixed(2)}`;
    } else {
        elements.discountLine.style.display = 'none';
        elements.discountAmount.textContent = `-$0.00`;
    }
    elements.totalAmount.textContent = `$${total.toFixed(2)}`;

    updateCheckoutState();
}

function updateCheckoutState() {
    const hasItems = cart.length > 0;
    const hasCustomer = elements.customerSelect.value !== "";
    elements.btnCheckout.disabled = !(hasItems && hasCustomer);
}

async function handleCheckout() {
    if (!currentStaffId) {
        showAlert('Staff identity not found. Please relogin.', 'error');
        return;
    }

    const customerId = elements.customerSelect.value;
    const isPaid = elements.isPaidCheck.checked;

    const dto = {
        customerId: parseInt(customerId),
        staffId: parseInt(currentStaffId),
        isPaid: isPaid,
        items: cart.map(i => ({
            partId: i.partId,
            quantity: i.quantity
        }))
    };

    elements.btnCheckout.disabled = true;
    elements.btnCheckout.textContent = 'Processing...';

    try {
        const res = await fetch(`${API_BASE_URL}/sales`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(dto)
        });

        if (res.ok) {
            const data = await res.json();
            showInvoice(data, isPaid);
            cart = [];
            renderCart();
            elements.customerSelect.value = "";
            elements.isPaidCheck.checked = true;
            fetchParts(); // Refresh stock
        } else {
            const errData = await res.json();
            showAlert(errData.message || 'Failed to complete sale', 'error');
        }
    } catch (err) {
        showAlert('An error occurred during checkout', 'error');
    } finally {
        elements.btnCheckout.textContent = 'Complete Sale';
        updateCheckoutState();
    }
}

function showInvoice(saleData, wasPaid) {
    let html = `
        <div class="invoice-header">
            <div class="invoice-title">Parts Pasal</div>
            <div class="invoice-meta">Sale Invoice #${saleData.id || 'N/A'}</div>
            <div class="invoice-meta">${new Date().toLocaleString()}</div>
        </div>
        <div class="invoice-grid">
            <div class="invoice-row">
                <span class="invoice-label">Customer:</span>
                <span class="invoice-value">${elements.customerSelect.options[elements.customerSelect.selectedIndex].text}</span>
            </div>
            <div class="invoice-row">
                <span class="invoice-label">Payment Status:</span>
                <span class="invoice-value" style="color: ${wasPaid ? '#22c55e' : '#facc15'}">${wasPaid ? 'Paid' : 'Unpaid'}</span>
            </div>
        </div>
        <table class="invoice-table">
            <thead>
                <tr>
                    <th>Item</th>
                    <th style="text-align: center;">Qty</th>
                    <th style="text-align: right;">Total</th>
                </tr>
            </thead>
            <tbody>
    `;

    let subtotal = 0;
    cart.forEach(item => {
        const lineTotal = item.price * item.quantity;
        subtotal += lineTotal;
        html += `
            <tr>
                <td>${item.name}</td>
                <td style="text-align: center;">${item.quantity}</td>
                <td style="text-align: right;">$${lineTotal.toFixed(2)}</td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
        <div class="invoice-summary">
            <div class="summary-row">
                <span class="summary-label">Subtotal:</span>
                <span class="summary-val">$${saleData.totalAmount.toFixed(2)}</span>
            </div>
    `;

    if (saleData.discountAmount > 0) {
        html += `
            <div class="summary-row">
                <span class="summary-label" style="color: #22c55e;">Loyalty Discount (10%):</span>
                <span class="summary-val" style="color: #22c55e;">-$${saleData.discountAmount.toFixed(2)}</span>
            </div>
        `;
    }

    html += `
            <div class="summary-row" style="margin-top: 8px; font-size: 16px; border-top: 1px dashed #444; padding-top: 8px;">
                <span class="summary-label" style="color: #fff;">Total:</span>
                <span class="summary-val" style="color: #22d3ee;">$${saleData.finalAmount.toFixed(2)}</span>
            </div>
        </div>
    `;

    elements.invoiceContent.innerHTML = html;
    elements.invoiceModal.classList.add('show');
}

window.closeInvoiceModal = function() {
    elements.invoiceModal.classList.remove('show');
}
