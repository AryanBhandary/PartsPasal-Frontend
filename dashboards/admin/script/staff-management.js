const API_BASE_URL = 'http://localhost:5211/api';
let allStaff = [];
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

async function loadStaff() {
    try {
        const res = await fetch(`${API_BASE_URL}/Admin/staffs`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allStaff = await res.json();
        updateStats();
        renderTable();
    } catch {
        document.getElementById('loadingSpinner').textContent = 'Failed to load staff members. Is the backend running?';
    }
}

function updateStats() {
    document.getElementById('statTotal').textContent = allStaff.length;
}

function renderTable() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allStaff.filter(s =>
        s.name.toLowerCase().includes(search) ||
        (s.email || '').toLowerCase().includes(search)
    );

    document.getElementById('loadingSpinner').style.display = 'none';

    if (filtered.length === 0) {
        document.getElementById('staffTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('staffTable').style.display = 'table';

    const tbody = document.getElementById('staffTableBody');
    tbody.innerHTML = '';
    filtered.forEach(s => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${s.id}</td>
            <td><strong>${escHtml(s.name)}</strong></td>
            <td>${escHtml(s.email)}</td>
            <td>${escHtml(s.phoneNumber || '\u2014')}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="openEditModal(${s.id})">Edit</button>
                    <button class="btn-danger btn-sm" onclick="openConfirmDelete(${s.id}, '${escHtml(s.name)}')">Delete</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function openRegisterModal() {
    document.getElementById('modalTitle').textContent = 'Register Staff';
    document.getElementById('staffId').value = '';
    document.getElementById('staffForm').reset();
    document.getElementById('submitBtn').textContent = 'Register Staff';
    clearModalAlert();

    // Show authentication fields for registration
    document.getElementById('authFieldsRow').style.display = 'flex';
    document.getElementById('staffEmail').required = true;
    document.getElementById('staffPassword').required = true;

    document.getElementById('staffModal').classList.add('show');
}

function openEditModal(id) {
    const s = allStaff.find(x => x.id === id);
    if (!s) return;

    document.getElementById('modalTitle').textContent = 'Edit Staff Details';
    document.getElementById('staffId').value = s.id;
    document.getElementById('staffName').value = s.name;
    document.getElementById('staffPhone').value = s.phoneNumber;
    document.getElementById('staffAddress').value = s.address || ''; // Load current address
    document.getElementById('submitBtn').textContent = 'Save Changes';
    clearModalAlert();

    // Hide authentication fields since email and password are not part of UpdateStaffDto
    document.getElementById('authFieldsRow').style.display = 'none';
    document.getElementById('staffEmail').required = false;
    document.getElementById('staffPassword').required = false;

    document.getElementById('staffModal').classList.add('show');
}

function closeModal() {
    document.getElementById('staffModal').classList.remove('show');
}

async function submitStaffForm(e) {
    e.preventDefault();
    clearModalAlert();
    const id = document.getElementById('staffId').value;
    const isEdit = !!id;

    const payload = {
        name: document.getElementById('staffName').value,
        phoneNumber: document.getElementById('staffPhone').value,
        address: document.getElementById('staffAddress').value || null
    };

    if (!isEdit) {
        payload.email = document.getElementById('staffEmail').value;
        payload.password = document.getElementById('staffPassword').value;
    }

    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving\u2026';

    try {
        let res;
        if (isEdit) {
            res = await fetch(`${API_BASE_URL}/Admin/staffs/${id}`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify(payload)
            });
        } else {
            res = await fetch(`${API_BASE_URL}/Admin/staffs`, {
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

        closeModal();
        showAlert(data.message || (isEdit ? 'Staff member updated successfully.' : 'Staff member registered successfully.'), 'success');
        await loadStaff();
    } catch {
        showModalAlert('Network error. Make sure the backend is running.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Save Changes' : 'Register Staff';
    }
}

function openConfirmDelete(id, name) {
    deleteTargetId = id;
    document.getElementById('confirmText').textContent = `Are you sure you want to remove staff member "${name}"? This cannot be undone.`;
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
        const res = await fetch(`${API_BASE_URL}/Admin/staffs/${deleteTargetId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            showAlert(data.message || 'Failed to remove staff member.', 'error');
        } else {
            showAlert(data.message || 'Staff member removed successfully.', 'success');
            await loadStaff();
        }
    } catch {
        showAlert('Network error. Make sure the backend is running.', 'error');
    } finally {
        closeConfirm();
        btn.disabled = false;
        btn.textContent = 'Delete';
    }
}

// Close modals when clicking overlay
document.getElementById('staffModal').addEventListener('click', function(e) { if (e.target === this) closeModal(); });
document.getElementById('confirmModal').addEventListener('click', function(e) { if (e.target === this) closeConfirm(); });

// Load initial data
loadStaff();
