const API_BASE_URL = 'http://localhost:5211/api';
let allVendors = [];
let deleteTargetId = null;

function getToken() { return localStorage.getItem('token'); }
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
    setTimeout(() => { box.style.display = 'none'; }, 4000);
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

function escHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function categoryLabel(cat) {
    const map = { 'Parts': '#22d3ee', 'Services': '#a78bfa' };
    const color = map[cat] || '#888';
    return `<span style="color:${color};font-weight:600;">${escHtml(cat)}</span>`;
}

async function loadVendors() {
    try {
        const res = await fetch(`${API_BASE_URL}/vendors`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allVendors = await res.json();
        updateStats();
        renderTable();
    } catch {
        document.getElementById('loadingSpinner').textContent = 'Failed to load vendors. Is the backend running?';
    }
}

function updateStats() {
    document.getElementById('statTotal').textContent = allVendors.length;
    document.getElementById('statParts').textContent = allVendors.filter(v => v.category === 'Parts').length;
    document.getElementById('statServices').textContent = allVendors.filter(v => v.category === 'Services').length;
}

function renderTable() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allVendors.filter(v =>
        v.name.toLowerCase().includes(search) ||
        (v.email || '').toLowerCase().includes(search) ||
        (v.category || '').toLowerCase().includes(search) ||
        (v.contactPerson || '').toLowerCase().includes(search)
    );

    document.getElementById('loadingSpinner').style.display = 'none';

    if (filtered.length === 0) {
        document.getElementById('vendorsTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('vendorsTable').style.display = 'table';

    const tbody = document.getElementById('vendorsTableBody');
    tbody.innerHTML = '';
    filtered.forEach(v => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${v.id}</td>
            <td><strong>${escHtml(v.name)}</strong></td>
            <td>${escHtml(v.contactPerson || '\u2014')}</td>
            <td>${escHtml(v.phone)}</td>
            <td>${escHtml(v.email)}</td>
            <td>${categoryLabel(v.category)}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="viewVendorParts(${v.id}, '${escHtml(v.name)}')">Parts</button>
                    <button class="btn-secondary btn-sm" onclick="openEditModal(${v.id})">Edit</button>
                    <button class="btn-danger btn-sm" onclick="openConfirmDelete(${v.id}, '${escHtml(v.name)}')">Delete</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function openAddModal() {
    document.getElementById('modalTitle').textContent = 'Add Vendor';
    document.getElementById('vendorId').value = '';
    document.getElementById('vendorForm').reset();
    document.getElementById('submitBtn').textContent = 'Add Vendor';
    clearModalAlert();
    document.getElementById('vendorModal').classList.add('show');
}

function openEditModal(id) {
    const v = allVendors.find(x => x.id === id);
    if (!v) return;
    document.getElementById('modalTitle').textContent = 'Edit Vendor';
    document.getElementById('vendorId').value = v.id;
    document.getElementById('vendorName').value = v.name;
    document.getElementById('vendorContactPerson').value = v.contactPerson || '';
    document.getElementById('vendorPhone').value = v.phone;
    document.getElementById('vendorEmail').value = v.email;
    document.getElementById('vendorAddress').value = v.address || '';
    const catMap = { 'Parts': '1', 'Services': '2' };
    document.getElementById('vendorCategory').value = catMap[v.category] || '';
    document.getElementById('submitBtn').textContent = 'Save Changes';
    clearModalAlert();
    document.getElementById('vendorModal').classList.add('show');
}

function closeModal() {
    document.getElementById('vendorModal').classList.remove('show');
}

async function submitVendorForm(e) {
    e.preventDefault();
    clearModalAlert();
    const id = document.getElementById('vendorId').value;
    const payload = {
        name: document.getElementById('vendorName').value,
        contactPerson: document.getElementById('vendorContactPerson').value || null,
        phone: document.getElementById('vendorPhone').value,
        email: document.getElementById('vendorEmail').value,
        address: document.getElementById('vendorAddress').value || null,
        category: parseInt(document.getElementById('vendorCategory').value)
    };

    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving\u2026';

    try {
        let res;
        if (id) {
            res = await fetch(`${API_BASE_URL}/vendors/${id}`, {
                method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload)
            });
        } else {
            res = await fetch(`${API_BASE_URL}/vendors`, {
                method: 'POST', headers: authHeaders(), body: JSON.stringify(payload)
            });
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { showModalAlert(data.message || `Error ${res.status}`); return; }
        closeModal();
        showAlert(data.message || (id ? 'Vendor updated.' : 'Vendor added.'), 'success');
        await loadVendors();
    } catch {
        showModalAlert('Network error. Make sure the backend is running.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = id ? 'Save Changes' : 'Add Vendor';
    }
}

async function viewVendorParts(id, name) {
    document.getElementById('partsModalTitle').textContent = `Parts from ${name}`;
    document.getElementById('partsModalContent').innerHTML = '<div class="loading-spinner">Loading parts\u2026</div>';
    document.getElementById('partsModal').classList.add('show');

    try {
        const res = await fetch(`${API_BASE_URL}/vendors/${id}/parts`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        const parts = await res.json();

        if (!parts || parts.length === 0) {
            document.getElementById('partsModalContent').innerHTML =
                '<div class="empty-state"><p>No parts associated with this vendor.</p></div>';
            return;
        }

        let html = '<div class="data-table-container" style="margin-top:8px;"><table class="data-table"><thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Price (Rs.)</th><th>Stock</th></tr></thead><tbody>';
        parts.forEach(p => {
            html += `<tr><td>#${p.id}</td><td>${escHtml(p.name)}</td><td>${escHtml(p.category)}</td><td>Rs. ${Number(p.price).toLocaleString('en-NP', {minimumFractionDigits:2})}</td><td>${p.stockQuantity}</td></tr>`;
        });
        html += '</tbody></table></div>';
        document.getElementById('partsModalContent').innerHTML = html;
    } catch {
        document.getElementById('partsModalContent').innerHTML =
            '<div class="alert-box alert-error" style="display:block;">Failed to load vendor parts.</div>';
    }
}

function closePartsModal() {
    document.getElementById('partsModal').classList.remove('show');
}

function openConfirmDelete(id, name) {
    deleteTargetId = id;
    document.getElementById('confirmText').textContent = `Are you sure you want to delete vendor "${name}"? This cannot be undone.`;
    document.getElementById('confirmModal').classList.add('show');
}

function closeConfirm() {
    deleteTargetId = null;
    document.getElementById('confirmModal').classList.remove('show');
}

async function confirmDelete() {
    if (!deleteTargetId) return;
    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.textContent = 'Deleting\u2026';
    try {
        const res = await fetch(`${API_BASE_URL}/vendors/${deleteTargetId}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { showAlert(data.message || 'Failed to delete vendor.', 'error'); }
        else { showAlert(data.message || 'Vendor deleted.', 'success'); await loadVendors(); }
    } catch {
        showAlert('Network error.', 'error');
    } finally {
        closeConfirm();
        btn.disabled = false;
        btn.textContent = 'Delete';
    }
}

// Close on overlay click
document.getElementById('vendorModal').addEventListener('click', function(e) { if (e.target === this) closeModal(); });
document.getElementById('partsModal').addEventListener('click', function(e) { if (e.target === this) closePartsModal(); });
document.getElementById('confirmModal').addEventListener('click', function(e) { if (e.target === this) closeConfirm(); });

loadVendors();
