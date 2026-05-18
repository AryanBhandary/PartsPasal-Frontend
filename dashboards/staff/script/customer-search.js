const API_BASE_URL = 'http://localhost:5211/api';
let allCustomers = [];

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
    setTimeout(() => { box.style.display = 'none'; }, 4000);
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
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function loadCustomers() {
    try {
        const res = await fetch(`${API_BASE_URL}/Staff/customers`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        allCustomers = await res.json();
        updateStats();
        renderTable();
    } catch (err) {
        document.getElementById('loadingSpinner').textContent = 'Failed to load customers. Is the backend running?';
    }
}

function updateStats() {
    document.getElementById('statTotal').textContent = allCustomers.length;
    let vehicleCount = 0;
    allCustomers.forEach(c => {
        if (c.vehicles) {
            vehicleCount += c.vehicles.length;
        }
    });
    document.getElementById('statVehicles').textContent = vehicleCount;
}

function renderTable() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allCustomers.filter(c =>
        c.name.toLowerCase().includes(search) ||
        (c.email || '').toLowerCase().includes(search) ||
        (c.phoneNumber || '').toLowerCase().includes(search) ||
        (c.address || '').toLowerCase().includes(search) ||
        (c.vehicles || []).some(v => 
            v.licensePlate.toLowerCase().includes(search) || 
            v.model.toLowerCase().includes(search)
        )
    );

    document.getElementById('loadingSpinner').style.display = 'none';

    if (filtered.length === 0) {
        document.getElementById('customersTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('customersTable').style.display = 'table';

    const tbody = document.getElementById('customersTableBody');
    tbody.innerHTML = '';
    filtered.forEach(c => {
        const tr = document.createElement('tr');
        
        // Build vehicles pill display
        let vehiclesHtml = '';
        if (c.vehicles && c.vehicles.length > 0) {
            c.vehicles.forEach(v => {
                vehiclesHtml += `<span style="display:inline-block;background:rgba(34,211,238,0.1);color:#22d3ee;border:1px solid rgba(34,211,238,0.2);padding:2px 8px;border-radius:4px;font-size:12px;margin:2px;font-weight:500;">
                    ${escHtml(v.model)} (${escHtml(v.licensePlate)})
                </span>`;
            });
        } else {
            vehiclesHtml = '<em style="color:#666;font-size:13px;">No vehicles</em>';
        }

        tr.innerHTML = `
            <td>#${c.id}</td>
            <td><strong>${escHtml(c.name)}</strong></td>
            <td>${escHtml(c.email || '\u2014')}</td>
            <td>${escHtml(c.phoneNumber || '\u2014')}</td>
            <td>${escHtml(c.address || '\u2014')}</td>
            <td>${vehiclesHtml}</td>
            <td>
                <div class="table-actions">
                    <button class="btn-primary btn-sm" onclick="openVehicleModal(${c.id}, '${escHtml(c.name)}')">Add Vehicle</button>
                    <button class="btn-secondary btn-sm" onclick="viewHistory(${c.id}, '${escHtml(c.name)}')">History</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ================= REGISTER CUSTOMER MODAL =================

function openRegisterModal() {
    document.getElementById('registerForm').reset();
    clearModalAlert('registerModalAlert');
    document.getElementById('registerModal').classList.add('show');
}

function closeRegisterModal() {
    document.getElementById('registerModal').classList.remove('show');
}

async function submitRegisterForm(e) {
    e.preventDefault();
    clearModalAlert('registerModalAlert');

    const payload = {
        name: document.getElementById('customerName').value,
        email: document.getElementById('customerEmail').value,
        phoneNumber: document.getElementById('customerPhone').value,
        address: document.getElementById('customerAddress').value || null,
        password: document.getElementById('customerPassword').value
    };

    const submitBtn = document.getElementById('registerSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering…';

    try {
        const res = await fetch(`${API_BASE_URL}/Staff/register-customer`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showModalAlert('registerModalAlert', data.message || `Error ${res.status}`);
            return;
        }
        closeRegisterModal();
        showAlert(data.message || 'Customer registered successfully.', 'success');
        await loadCustomers();
    } catch (err) {
        showModalAlert('registerModalAlert', 'Network error. Make sure the backend is running.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register Customer';
    }
}

// ================= ADD VEHICLE MODAL =================

function openVehicleModal(customerId, customerName) {
    document.getElementById('vehicleForm').reset();
    document.getElementById('vehicleCustomerId').value = customerId;
    document.getElementById('vehicleModalTitle').textContent = `Add Vehicle for ${customerName}`;
    clearModalAlert('vehicleModalAlert');
    document.getElementById('vehicleModal').classList.add('show');
}

function closeVehicleModal() {
    document.getElementById('vehicleModal').classList.remove('show');
}

async function submitVehicleForm(e) {
    e.preventDefault();
    clearModalAlert('vehicleModalAlert');

    const customerId = document.getElementById('vehicleCustomerId').value;
    const payload = {
        licensePlate: document.getElementById('vehiclePlate').value,
        model: document.getElementById('vehicleModel').value,
        year: parseInt(document.getElementById('vehicleYear').value),
        mileage: parseInt(document.getElementById('vehicleMileage').value || 0),
        vin: document.getElementById('vehicleVIN').value || null
    };

    const submitBtn = document.getElementById('vehicleSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Adding…';

    try {
        const res = await fetch(`${API_BASE_URL}/Staff/customers/${customerId}/vehicles`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showModalAlert('vehicleModalAlert', data.message || `Error ${res.status}`);
            return;
        }
        closeVehicleModal();
        showAlert(data.message || 'Vehicle added successfully.', 'success');
        await loadCustomers();
    } catch (err) {
        showModalAlert('vehicleModalAlert', 'Network error. Make sure the backend is running.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Add Vehicle';
    }
}

// ================= CUSTOMER HISTORY MODAL =================

function closeHistoryModal() {
    document.getElementById('historyModal').classList.remove('show');
}

async function viewHistory(customerId, customerName) {
    document.getElementById('historyModalTitle').textContent = `History of ${customerName}`;
    const contentBox = document.getElementById('historyModalContent');
    contentBox.innerHTML = '<div class="loading-spinner">Loading history details…</div>';
    clearModalAlert('historyModalAlert');
    document.getElementById('historyModal').classList.add('show');

    try {
        const res = await fetch(`${API_BASE_URL}/Staff/customers/${customerId}/history`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error();
        const history = await res.json();

        // 1. Render Vehicles
        let vehiclesHtml = '';
        if (history.vehicles && history.vehicles.length > 0) {
            vehiclesHtml = '<table class="data-table"><thead><tr><th>Plate</th><th>Model</th><th>Year</th><th>Mileage</th><th>VIN</th></tr></thead><tbody>';
            history.vehicles.forEach(v => {
                vehiclesHtml += `<tr>
                    <td><strong>${escHtml(v.licensePlate)}</strong></td>
                    <td>${escHtml(v.model)}</td>
                    <td>${v.year}</td>
                    <td>${v.mileage ? v.mileage.toLocaleString() + ' km' : '0 km'}</td>
                    <td>${escHtml(v.vin || '\u2014')}</td>
                </tr>`;
            });
            vehiclesHtml += '</tbody></table>';
        } else {
            vehiclesHtml = '<em style="color:#666;font-size:14px;padding:8px 0;display:block;">No vehicles registered.</em>';
        }

        // 2. Render Appointments
        let appointmentsHtml = '';
        if (history.appointments && history.appointments.length > 0) {
            appointmentsHtml = '<table class="data-table"><thead><tr><th>Date</th><th>Description</th><th>Status</th></tr></thead><tbody>';
            history.appointments.forEach(a => {
                const dateText = new Date(a.appointmentDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
                let statusBadge = '';
                if (a.status.toLowerCase() === 'pending') statusBadge = '<span class="status-badge status-pending">Pending</span>';
                else if (a.status.toLowerCase() === 'completed') statusBadge = '<span class="status-badge status-completed">Completed</span>';
                else statusBadge = `<span class="status-badge status-inprogress">${escHtml(a.status)}</span>`;

                appointmentsHtml += `<tr>
                    <td>${dateText}</td>
                    <td>${escHtml(a.description || 'Service Appointment')}</td>
                    <td>${statusBadge}</td>
                </tr>`;
            });
            appointmentsHtml += '</tbody></table>';
        } else {
            appointmentsHtml = '<em style="color:#666;font-size:14px;padding:8px 0;display:block;">No appointment records.</em>';
        }

        // 3. Render Part Requests
        let requestsHtml = '';
        if (history.partRequests && history.partRequests.length > 0) {
            requestsHtml = '<table class="data-table"><thead><tr><th>Request Date</th><th>Part Requested</th><th>Description</th><th>Status</th></tr></thead><tbody>';
            history.partRequests.forEach(r => {
                const dateText = new Date(r.requestDate).toLocaleDateString('en-US', { dateStyle: 'medium' });
                let statusBadge = '';
                if (r.status.toLowerCase() === 'requested') statusBadge = '<span class="status-badge status-pending">Requested</span>';
                else if (r.status.toLowerCase() === 'approved') statusBadge = '<span class="status-badge status-approved">Approved</span>';
                else if (r.status.toLowerCase() === 'completed') statusBadge = '<span class="status-badge status-completed">Completed</span>';
                else statusBadge = `<span class="status-badge status-cancelled">${escHtml(r.status)}</span>`;

                requestsHtml += `<tr>
                    <td>${dateText}</td>
                    <td><strong>${escHtml(r.partName)}</strong></td>
                    <td>${escHtml(r.description || '\u2014')}</td>
                    <td>${statusBadge}</td>
                </tr>`;
            });
            requestsHtml += '</tbody></table>';
        } else {
            requestsHtml = '<em style="color:#666;font-size:14px;padding:8px 0;display:block;">No part requests.</em>';
        }

        // 4. Render Sales Purchases
        let purchasesHtml = '';
        if (history.purchases && history.purchases.length > 0) {
            purchasesHtml = '<table class="data-table"><thead><tr><th>Sale Date</th><th>Invoice ID</th><th>Total</th><th>Final Amount</th><th>Status</th></tr></thead><tbody>';
            history.purchases.forEach(p => {
                const dateText = new Date(p.saleDate).toLocaleDateString('en-US', { dateStyle: 'medium' });
                const paidBadge = p.isPaid 
                    ? '<span class="status-badge status-paid">Paid</span>' 
                    : '<span class="status-badge status-cancelled">Unpaid</span>';

                purchasesHtml += `<tr>
                    <td>${dateText}</td>
                    <td>#${p.id}</td>
                    <td>Rs. ${p.totalAmount.toLocaleString()}</td>
                    <td><strong>Rs. ${p.finalAmount.toLocaleString()}</strong></td>
                    <td>${paidBadge}</td>
                </tr>`;
            });
            purchasesHtml += '</tbody></table>';
        } else {
            purchasesHtml = '<em style="color:#666;font-size:14px;padding:8px 0;display:block;">No purchase transactions.</em>';
        }

        contentBox.innerHTML = `
            <div>
                <h3 style="color:#fff;font-size:15px;margin-bottom:8px;border-left:3px solid #22d3ee;padding-left:8px;text-transform:uppercase;letter-spacing:0.5px;">Customer Vehicles</h3>
                <div class="data-table-container">${vehiclesHtml}</div>
            </div>
            <div>
                <h3 style="color:#fff;font-size:15px;margin-bottom:8px;border-left:3px solid #facc15;padding-left:8px;text-transform:uppercase;letter-spacing:0.5px;">Service Appointments</h3>
                <div class="data-table-container">${appointmentsHtml}</div>
            </div>
            <div>
                <h3 style="color:#fff;font-size:15px;margin-bottom:8px;border-left:3px solid #a78bfa;padding-left:8px;text-transform:uppercase;letter-spacing:0.5px;">Part Requests</h3>
                <div class="data-table-container">${requestsHtml}</div>
            </div>
            <div>
                <h3 style="color:#fff;font-size:15px;margin-bottom:8px;border-left:3px solid #22c55e;padding-left:8px;text-transform:uppercase;letter-spacing:0.5px;">Purchase Invoices</h3>
                <div class="data-table-container">${purchasesHtml}</div>
            </div>
        `;
    } catch (err) {
        showModalAlert('historyModalAlert', 'Failed to fetch customer history details.');
    }
}

// Close modals when clicking overlay
document.getElementById('registerModal').addEventListener('click', function(e) { 
    if (e.target === this) closeRegisterModal(); 
});
document.getElementById('vehicleModal').addEventListener('click', function(e) { 
    if (e.target === this) closeVehicleModal(); 
});
document.getElementById('historyModal').addEventListener('click', function(e) { 
    if (e.target === this) closeHistoryModal(); 
});

// Initial load
loadCustomers();
