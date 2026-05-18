const API_BASE_URL = 'http://localhost:5211/api';
let allParts = [];
let allVendors = [];
let allPurchases = [];
let deleteTargetId = null;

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

// ── Load Data ─────────────────────────────────────────────
async function loadAll() {
    await Promise.all([loadParts(), loadVendors(), loadPurchases()]);
}

async function loadParts() {
    try {
        const res = await fetch(`${API_BASE_URL}/parts`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allParts = await res.json();
        updateStats();
        renderTable();
    } catch {
        document.getElementById('loadingSpinner').textContent = 'Failed to load inventory. Is the backend running?';
    }
}

async function loadVendors() {
    try {
        const res = await fetch(`${API_BASE_URL}/vendors`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) return;
        allVendors = await res.json();

        // Populate vendor dropdown in Add Part modal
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

async function loadPurchases() {
    try {
        const res = await fetch(`${API_BASE_URL}/purchase`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) return;
        allPurchases = await res.json();
    } catch {}
}

// Find the vendor for a part from its details or purchase history
function findVendorForPart(partId) {
    // 1. Check if the part itself has a vendorId assigned
    const part = allParts.find(p => p.id === partId);
    if (part && part.vendorId) {
        return part.vendorId;
    }

    // 2. Look through purchases (newest first) to find which vendor supplied this part
    const sorted = [...allPurchases].sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate));
    for (const purchase of sorted) {
        if (purchase.items && purchase.items.some(item => item.vehiclePartId === partId)) {
            return purchase.vendorId;
        }
    }
    return null;
}

function updateStats() {
    document.getElementById('statTotal').textContent = allParts.length;
    document.getElementById('statLowStock').textContent = allParts.filter(p => p.stockQuantity > 0 && p.stockQuantity <= p.minStockThreshold).length;
    document.getElementById('statOutOfStock').textContent = allParts.filter(p => p.stockQuantity === 0).length;
    const cats = new Set(allParts.map(p => p.category));
    document.getElementById('statCategories').textContent = cats.size;
}

function renderTable() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allParts.filter(p =>
        p.name.toLowerCase().includes(search) ||
        p.category.toLowerCase().includes(search)
    );

    document.getElementById('loadingSpinner').style.display = 'none';

    if (filtered.length === 0) {
        document.getElementById('partsTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('partsTable').style.display = 'table';

    const tbody = document.getElementById('partsTableBody');
    tbody.innerHTML = '';
    filtered.forEach(p => {
        let stockStatus = '';
        if (p.stockQuantity === 0) {
            stockStatus = '<span class="status-badge status-cancelled">Out of Stock</span>';
        } else if (p.stockQuantity <= p.minStockThreshold) {
            stockStatus = '<span class="status-badge status-pending">Low Stock</span>';
        } else {
            stockStatus = '<span class="status-badge status-confirmed">In Stock</span>';
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${p.id}</td>
            <td><strong>${escHtml(p.name)}</strong></td>
            <td>${escHtml(p.category)}</td>
            <td>Rs. ${Number(p.price).toLocaleString('en-NP', {minimumFractionDigits:2})}</td>
            <td>${p.stockQuantity}</td>
            <td>${p.minStockThreshold}</td>
            <td>${stockStatus}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="openAddStockModal(${p.id})">Add Stock</button>
                    <button class="btn-danger btn-sm" onclick="openConfirmRemove(${p.id}, '${escHtml(p.name)}')">Remove</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ── Add Part to Inventory Modal ───────────────────────────
function openAddPartModal() {
    // Populate parts dropdown
    const sel = document.getElementById('selectPart');
    sel.innerHTML = '<option value="">\u2014 Select Part \u2014</option>';
    allParts.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `#${p.id} — ${p.name} (Rs. ${Number(p.price).toFixed(2)})`;
        opt.dataset.price = p.price;
        sel.appendChild(opt);
    });

    document.getElementById('addPartForm').reset();
    document.getElementById('addPartTotal').textContent = 'Rs. 0.00';
    document.getElementById('addPartModalAlert').style.display = 'none';
    document.getElementById('addPartModal').classList.add('show');
}

function closeAddPartModal() {
    document.getElementById('addPartModal').classList.remove('show');
}

function onPartSelected() {
    updateAddPartTotal();
}

function updateAddPartTotal() {
    const sel = document.getElementById('selectPart');
    const price = parseFloat(sel.selectedOptions[0]?.dataset?.price) || 0;
    const qty = parseInt(document.getElementById('addPartQty').value) || 0;
    document.getElementById('addPartTotal').textContent = 'Rs. ' + (price * qty).toLocaleString('en-NP', {minimumFractionDigits:2});
}

async function submitAddPart(e) {
    e.preventDefault();
    const alertBox = document.getElementById('addPartModalAlert');
    alertBox.style.display = 'none';

    const partId = parseInt(document.getElementById('selectPart').value);
    const vendorId = parseInt(document.getElementById('selectVendor').value);
    const qty = parseInt(document.getElementById('addPartQty').value);
    const part = allParts.find(p => p.id === partId);

    if (!part) {
        alertBox.textContent = 'Please select a part.';
        alertBox.className = 'alert-box alert-error';
        alertBox.style.display = 'block';
        return;
    }

    const btn = document.getElementById('addPartSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Processing…';

    try {
        const res = await fetch(`${API_BASE_URL}/purchase`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                vendorId: vendorId,
                items: [{ vehiclePartId: partId, quantity: qty, unitPrice: part.price }]
            })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            alertBox.textContent = data.message || `Error ${res.status}`;
            alertBox.className = 'alert-box alert-error';
            alertBox.style.display = 'block';
            return;
        }

        closeAddPartModal();
        showAlert(`${qty} units of "${part.name}" added to inventory. Purchase invoice #${data.purchaseId} generated.`, 'success');
        await Promise.all([loadParts(), loadPurchases()]);
    } catch {
        alertBox.textContent = 'Network error. Make sure the backend is running.';
        alertBox.className = 'alert-box alert-error';
        alertBox.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Add & Generate Invoice';
    }
}

// ── Add Stock Modal (quantity only) ───────────────────────
function openAddStockModal(partId) {
    const part = allParts.find(p => p.id === partId);
    if (!part) return;

    const vendorId = findVendorForPart(partId);
    if (!vendorId) {
        showAlert(`No vendor found for "${part.name}". Use "Add Part to Inventory" with a vendor instead.`, 'error');
        return;
    }

    const vendor = allVendors.find(v => v.id === vendorId);
    const vendorName = vendor ? vendor.name : `Vendor #${vendorId}`;

    document.getElementById('stockPartId').value = partId;
    document.getElementById('stockPartPrice').value = part.price;
    document.getElementById('stockVendorId').value = vendorId;
    document.getElementById('stockPartInfo').textContent = `${part.name} — Rs. ${Number(part.price).toFixed(2)}/unit | Vendor: ${vendorName}`;
    document.getElementById('stockForm').reset();
    document.getElementById('stockQty').value = '';
    document.getElementById('stockTotalPreview').textContent = 'Rs. 0.00';
    document.getElementById('stockModalAlert').style.display = 'none';
    document.getElementById('stockModal').classList.add('show');
}

function closeStockModal() {
    document.getElementById('stockModal').classList.remove('show');
}

function updateStockTotal() {
    const qty = parseInt(document.getElementById('stockQty').value) || 0;
    const price = parseFloat(document.getElementById('stockPartPrice').value) || 0;
    document.getElementById('stockTotalPreview').textContent = 'Rs. ' + (qty * price).toLocaleString('en-NP', {minimumFractionDigits:2});
}

async function submitAddStock(e) {
    e.preventDefault();
    const alertBox = document.getElementById('stockModalAlert');
    alertBox.style.display = 'none';

    const partId = parseInt(document.getElementById('stockPartId').value);
    const vendorId = parseInt(document.getElementById('stockVendorId').value);
    const qty = parseInt(document.getElementById('stockQty').value);
    const unitPrice = parseFloat(document.getElementById('stockPartPrice').value);

    const btn = document.getElementById('stockSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Processing…';

    try {
        const res = await fetch(`${API_BASE_URL}/purchase`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                vendorId: vendorId,
                items: [{ vehiclePartId: partId, quantity: qty, unitPrice: unitPrice }]
            })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            alertBox.textContent = data.message || `Error ${res.status}`;
            alertBox.className = 'alert-box alert-error';
            alertBox.style.display = 'block';
            return;
        }

        closeStockModal();
        showAlert(`Stock updated! ${qty} units added. Purchase invoice #${data.purchaseId} generated.`, 'success');
        await Promise.all([loadParts(), loadPurchases()]);
    } catch {
        alertBox.textContent = 'Network error. Make sure the backend is running.';
        alertBox.className = 'alert-box alert-error';
        alertBox.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Add Stock & Generate Invoice';
    }
}

// ── Remove from Inventory (Sets stock to 0) ────────────────────────────────────────────────
function openConfirmRemove(id, name) {
    deleteTargetId = id;
    document.getElementById('confirmText').textContent = `Are you sure you want to remove "${name}" from the inventory? This will set its stock to 0. It will remain in the catalog.`;
    document.getElementById('confirmModal').classList.add('show');
}

function closeConfirm() {
    deleteTargetId = null;
    document.getElementById('confirmModal').classList.remove('show');
}

async function confirmRemoveFromInventory() {
    if (!deleteTargetId) return;
    
    // Find part to get its other existing values
    const part = allParts.find(p => p.id === deleteTargetId);
    if (!part) return;

    const payload = {
        name: part.name,
        category: part.category,
        description: part.description,
        price: part.price,
        stockQuantity: 0, // <--- Set stock to 0
        minStockThreshold: part.minStockThreshold,
        vendorId: part.vendorId || null
    };

    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.textContent = 'Removing…';
    try {
        const res = await fetch(`${API_BASE_URL}/parts/${deleteTargetId}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showAlert(data.message || 'Failed to remove part from inventory.', 'error');
        } else {
            showAlert('Part removed from inventory (stock set to 0).', 'success');
            await loadParts();
        }
    } catch {
        showAlert('Network error.', 'error');
    } finally {
        closeConfirm();
        btn.disabled = false;
        btn.textContent = 'Remove';
    }
}

// Close modals on overlay click
document.getElementById('addPartModal').addEventListener('click', function(e) { if (e.target === this) closeAddPartModal(); });
document.getElementById('stockModal').addEventListener('click', function(e) { if (e.target === this) closeStockModal(); });
document.getElementById('confirmModal').addEventListener('click', function(e) { if (e.target === this) closeConfirm(); });

loadAll();
