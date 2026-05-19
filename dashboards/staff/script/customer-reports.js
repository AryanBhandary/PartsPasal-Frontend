const API_BASE_URL = 'http://localhost:5211/api';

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
    if (!box) return;
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, 4000);
}

function showModalAlert(alertId, msg, type = 'error') {
    const box = document.getElementById(alertId);
    if (!box) return;
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
}

function clearModalAlert(alertId) {
    const box = document.getElementById(alertId);
    if (!box) return;
    box.style.display = 'none';
}

function escHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function loadReports() {
    const mainLoader = document.getElementById('mainLoader');
    const reportsContent = document.getElementById('reportsContent');
    
    try {
        const res = await fetch(`${API_BASE_URL}/Staff/customer-reports`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });
        if (!res.ok) throw new Error('Failed to load reports');
        
        const data = await res.json();
        
        mainLoader.style.display = 'none';
        reportsContent.style.display = 'block';
        
        renderStats(data);
        renderTopSpenders(data.topSpenders);
        renderRegulars(data.regulars);
        renderPendingCredits(data.pendingCredits);
        
    } catch (err) {
        mainLoader.textContent = 'Failed to load customer reports. Is the backend running?';
        showAlert('Error loading reports details. Please try again.', 'error');
    }
}

function renderStats(data) {
    // 1. Top Spender
    if (data.topSpenders && data.topSpenders.length > 0) {
        const topS = data.topSpenders[0];
        document.getElementById('statTopSpender').textContent = topS.name;
        document.getElementById('statTopSpenderAmount').textContent = `Rs. ${topS.totalServiceSpent.toLocaleString()}`;
    } else {
        document.getElementById('statTopSpender').textContent = '\u2014';
        document.getElementById('statTopSpenderAmount').textContent = 'Rs. 0';
    }

    // 2. Top Regular
    if (data.regulars && data.regulars.length > 0) {
        const topR = data.regulars[0];
        document.getElementById('statTopRegular').textContent = topR.name;
        document.getElementById('statTopRegularVisits').textContent = `${topR.appointmentCount} appointments`;
    } else {
        document.getElementById('statTopRegular').textContent = '\u2014';
        document.getElementById('statTopRegularVisits').textContent = '0 appointments';
    }

    // 3. Pending Credit total
    if (data.pendingCredits && data.pendingCredits.length > 0) {
        const totalCredit = data.pendingCredits.reduce((sum, c) => sum + c.amountDue, 0);
        document.getElementById('statPendingCreditCount').textContent = `${data.pendingCredits.length} invoices`;
        document.getElementById('statPendingCreditTotal').textContent = `Rs. ${totalCredit.toLocaleString()} outstanding`;
    } else {
        document.getElementById('statPendingCreditCount').textContent = '0 invoices';
        document.getElementById('statPendingCreditTotal').textContent = 'Rs. 0 outstanding';
    }
}

function renderTopSpenders(list) {
    const tbody = document.getElementById('topSpendersBody');
    tbody.innerHTML = '';
    
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#666;">No spenders records available.</td></tr>`;
        return;
    }
    
    list.forEach(c => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${c.customerId}</td>
            <td><strong>${escHtml(c.name)}</strong></td>
            <td>${escHtml(c.email || '\u2014')}</td>
            <td>${escHtml(c.phoneNumber || '\u2014')}</td>
            <td>${c.purchaseCount}</td>
            <td style="color:#facc15;font-weight:600;">Rs. ${c.totalServiceSpent.toLocaleString()}</td>
            <td>
                <button class="btn-secondary btn-sm" onclick="viewHistory(${c.customerId}, '${escHtml(c.name)}')">View History</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function renderRegulars(list) {
    const tbody = document.getElementById('regularsBody');
    tbody.innerHTML = '';
    
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#666;">No regular clients found with 3+ appointments.</td></tr>`;
        return;
    }
    
    list.forEach(c => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${c.customerId}</td>
            <td><strong>${escHtml(c.name)}</strong></td>
            <td>${escHtml(c.email || '\u2014')}</td>
            <td>${escHtml(c.phoneNumber || '\u2014')}</td>
            <td><span style="display:inline-block;background:rgba(34,211,238,0.1);color:#22d3ee;border:1px solid rgba(34,211,238,0.2);padding:2px 8px;border-radius:4px;font-size:13px;font-weight:600;">${c.appointmentCount} bookings</span></td>
            <td>Rs. ${c.totalServiceSpent.toLocaleString()}</td>
            <td>
                <button class="btn-secondary btn-sm" onclick="viewHistory(${c.customerId}, '${escHtml(c.name)}')">View History</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function renderPendingCredits(list) {
    const tbody = document.getElementById('pendingCreditsBody');
    tbody.innerHTML = '';
    
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#666;">No outstanding pending credits found.</td></tr>`;
        return;
    }
    
    list.forEach(c => {
        const tr = document.createElement('tr');
        const saleDateText = new Date(c.saleDate).toLocaleDateString('en-US', { dateStyle: 'medium' });
        
        // Dynamic outstanding days styling
        let daysBadge = '';
        if (c.daysOutstanding >= 30) {
            daysBadge = `<span class="status-badge status-cancelled" style="font-weight:600;">${c.daysOutstanding} days (OVERDUE)</span>`;
        } else if (c.daysOutstanding >= 14) {
            daysBadge = `<span class="status-badge status-pending">${c.daysOutstanding} days</span>`;
        } else {
            daysBadge = `<span class="status-badge status-inprogress">${c.daysOutstanding} days</span>`;
        }

        tr.innerHTML = `
            <td>#${c.invoiceId}</td>
            <td>#${c.customerId}</td>
            <td><strong>${escHtml(c.customerName)}</strong></td>
            <td>${escHtml(c.customerEmail || '\u2014')}</td>
            <td>${saleDateText}</td>
            <td style="color:#ef4444;font-weight:600;">Rs. ${c.amountDue.toLocaleString()}</td>
            <td>${daysBadge}</td>
            <td>
                <button class="btn-secondary btn-sm" onclick="viewHistory(${c.customerId}, '${escHtml(c.customerName)}')">View History</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ================= CUSTOMER HISTORY MODAL (Synchronized with customer-search) =================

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
document.getElementById('historyModal').addEventListener('click', function(e) { 
    if (e.target === this) closeHistoryModal(); 
});

// Load reports on launch
loadReports();
