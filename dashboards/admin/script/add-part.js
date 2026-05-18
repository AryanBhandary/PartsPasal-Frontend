const API_BASE_URL = 'http://localhost:5211/api';
let allParts = [];
let allVendors = [];
let allPartRequests = [];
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
    await Promise.all([loadParts(), loadVendors(), loadPartRequests()]);
}

async function loadVendors() {
    try {
        const res = await fetch(`${API_BASE_URL}/vendors`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) return;
        allVendors = await res.json();
        const sel = document.getElementById('partVendor');
        sel.innerHTML = '<option value="">— Select Vendor —</option>';
        allVendors.forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.id;
            opt.textContent = `${v.name} (${v.category})`;
            sel.appendChild(opt);
        });
    } catch {
        showAlert('Failed to load vendors.', 'error');
    }
}

async function loadParts() {
    try {
        const res = await fetch(`${API_BASE_URL}/parts`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allParts = await res.json();
        renderPartsTable();
    } catch {
        document.getElementById('loadingSpinner').textContent = 'Failed to load parts.';
    }
}

function renderPartsTable() {
    const search = (document.getElementById('searchInput').value || '').toLowerCase();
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
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${p.id}</td>
            <td><strong>${escHtml(p.name)}</strong></td>
            <td>${escHtml(p.category)}</td>
            <td>Rs. ${Number(p.price).toLocaleString('en-NP', {minimumFractionDigits:2})}</td>
            <td>${escHtml(p.description || '—')}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="openEditModal(${p.id})">Edit</button>
                    <button class="btn-danger btn-sm" onclick="openConfirmDelete(${p.id}, '${escHtml(p.name)}')">Delete</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ── Load Part Requests ────────────────────────────────────
async function loadPartRequests() {
    try {
        const res = await fetch(`${API_BASE_URL}/admin/part-requests`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allPartRequests = await res.json();
        renderPartRequestsTable();
    } catch {
        document.getElementById('loadingRequestsSpinner').textContent = 'Failed to load requests.';
    }
}

function renderPartRequestsTable() {
    document.getElementById('loadingRequestsSpinner').style.display = 'none';

    if (allPartRequests.length === 0) {
        document.getElementById('requestsTable').style.display = 'none';
        document.getElementById('emptyRequestsState').style.display = 'block';
        return;
    }

    document.getElementById('emptyRequestsState').style.display = 'none';
    document.getElementById('requestsTable').style.display = 'table';

    const tbody = document.getElementById('requestsTableBody');
    tbody.innerHTML = '';
    allPartRequests.forEach(r => {
        let statusBadge = '';
        if (r.status === 'Requested') statusBadge = '<span class="status-badge status-pending">Requested</span>';
        else if (r.status === 'Ordered') statusBadge = '<span class="status-badge status-confirmed">Ordered</span>';
        else if (r.status === 'Arrived') statusBadge = '<span class="status-badge status-confirmed" style="background:#064e3b;color:#34d399;">Arrived</span>';
        else statusBadge = `<span class="status-badge status-cancelled">${r.status}</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${r.id}</td>
            <td><strong>${escHtml(r.partName)}</strong></td>
            <td>${escHtml(r.description || '—')}</td>
            <td>${new Date(r.requestDate).toLocaleDateString()}</td>
            <td>${statusBadge}</td>
            <td>
                ${r.status === 'Requested' || r.status === 'Ordered' ? 
                  `<button class="btn-primary btn-sm" onclick="openRequestRegistration(${r.id}, '${escHtml(r.partName)}', '${escHtml(r.description || '')}')">Add to Catalog</button>` 
                  : '—'}
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ── Modals ────────────────────────────────────────────────
function openRegisterModal() {
    document.getElementById('partModalTitle').textContent = 'Register New Part';
    document.getElementById('partId').value = '';
    document.getElementById('sourceRequestId').value = '';
    document.getElementById('partForm').reset();
    document.getElementById('partMinThreshold').value = '10';
    document.getElementById('vendorGroup').style.display = 'block';
    document.getElementById('partVendor').required = true;
    document.getElementById('submitBtn').textContent = 'Register Part';
    clearModalAlert();
    document.getElementById('partModal').classList.add('show');
}

function openEditModal(id) {
    const part = allParts.find(p => p.id === id);
    if (!part) return;
    
    document.getElementById('partModalTitle').textContent = 'Edit Part';
    document.getElementById('partId').value = part.id;
    document.getElementById('partName').value = part.name;
    document.getElementById('partCategory').value = part.category;
    document.getElementById('partDescription').value = part.description || '';
    document.getElementById('partPrice').value = part.price;
    document.getElementById('partMinThreshold').value = part.minStockThreshold;
    
    document.getElementById('vendorGroup').style.display = 'block';
    document.getElementById('partVendor').required = true;
    document.getElementById('partVendor').value = part.vendorId || '';
    
    document.getElementById('submitBtn').textContent = 'Save Changes';
    clearModalAlert();
    document.getElementById('partModal').classList.add('show');
}

function openRequestRegistration(reqId, partName, description) {
    document.getElementById('partModalTitle').textContent = 'Register Requested Part';
    document.getElementById('partId').value = '';
    document.getElementById('sourceRequestId').value = reqId;
    document.getElementById('partForm').reset();
    
    document.getElementById('partName').value = partName;
    document.getElementById('partDescription').value = description;
    document.getElementById('partMinThreshold').value = '10';
    
    document.getElementById('vendorGroup').style.display = 'block';
    document.getElementById('partVendor').required = true;
    
    document.getElementById('submitBtn').textContent = 'Register Part';
    clearModalAlert();
    document.getElementById('partModal').classList.add('show');
}

function closePartModal() {
    document.getElementById('partModal').classList.remove('show');
}

// ── Submit: Register/Edit ─────────────────────────────────
async function submitPartForm(e) {
    e.preventDefault();
    clearModalAlert();

    const id = document.getElementById('partId').value;
    const isEdit = !!id;

    // We must preserve existing stock when editing
    let stockQuantity = 0;
    if (isEdit) {
        const existingPart = allParts.find(p => p.id === parseInt(id));
        if (existingPart) stockQuantity = existingPart.stockQuantity;
    }

    const payload = {
        name: document.getElementById('partName').value,
        category: document.getElementById('partCategory').value,
        description: document.getElementById('partDescription').value || null,
        price: parseFloat(document.getElementById('partPrice').value),
        stockQuantity: stockQuantity,
        minStockThreshold: parseInt(document.getElementById('partMinThreshold').value) || 10,
        vendorId: parseInt(document.getElementById('partVendor').value) || null
    };

    const btn = document.getElementById('submitBtn');
    btn.disabled = true;
    btn.textContent = isEdit ? 'Saving…' : 'Registering…';

    try {
        let res;
        if (isEdit) {
            res = await fetch(`${API_BASE_URL}/parts/${id}`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify(payload)
            });
        } else {
            res = await fetch(`${API_BASE_URL}/parts`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(payload)
            });
        }

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            showModalAlert(data.message || `Error ${res.status}`);
            return;
        }

        // If this part was created from a customer request, mark the request as Arrived
        const sourceReqId = document.getElementById('sourceRequestId').value;
        if (!isEdit && sourceReqId) {
            try {
                // 3 = Arrived status
                await fetch(`${API_BASE_URL}/admin/part-requests/${sourceReqId}/status`, {
                    method: 'PUT',
                    headers: authHeaders(),
                    body: JSON.stringify(3) 
                });
                await loadPartRequests(); // Refresh requests table
            } catch (err) {
                console.error('Failed to update request status', err);
            }
        }

        closePartModal();
        showAlert(data.message || (isEdit ? 'Part updated successfully.' : 'Part registered successfully.'), 'success');
        await loadParts();
    } catch {
        showModalAlert('Network error. Make sure the backend is running.');
    } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Save Changes' : 'Register Part';
    }
}

// ── Delete ────────────────────────────────────────────────
function openConfirmDelete(id, name) {
    deleteTargetId = id;
    document.getElementById('confirmText').textContent = `Are you sure you want to permanently delete "${name}" from the system? This action cannot be undone.`;
    document.getElementById('confirmModal').classList.add('show');
}

function closeConfirm() {
    deleteTargetId = null;
    document.getElementById('confirmModal').classList.remove('show');
}

async function confirmDeletePart() {
    if (!deleteTargetId) return;
    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.textContent = 'Deleting…';
    try {
        const res = await fetch(`${API_BASE_URL}/parts/${deleteTargetId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            // Check if it's likely a foreign key constraint error (e.g. 500 Internal Server Error)
            const errorMsg = res.status === 500 
                ? 'Cannot delete this part because it is linked to purchase or sales history. Please remove it from the Inventory page instead to set its stock to 0.' 
                : (data.message || 'Failed to delete part.');
            showAlert(errorMsg, 'error');
        } else {
            showAlert(data.message || 'Part deleted permanently.', 'success');
            await loadParts();
        }
    } catch {
        showAlert('Network error.', 'error');
    } finally {
        closeConfirm();
        btn.disabled = false;
        btn.textContent = 'Delete Permanently';
    }
}

// Close modals on overlay click
document.getElementById('partModal').addEventListener('click', function(e) { if (e.target === this) closePartModal(); });
document.getElementById('confirmModal').addEventListener('click', function(e) { if (e.target === this) closeConfirm(); });

loadAll();
