const API_BASE_URL = 'http://localhost:5211/api';

let allNotifications = [];

function getToken() {
    return localStorage.getItem('token');
}

function escHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showAlert(msg, type = 'success') {
    const box = document.getElementById('alertBox');
    box.textContent = msg;
    box.className = `alert-box alert-${type}`;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, 5000);
}

function toNiceDate(iso) {
    try {
        return new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    } catch {
        return String(iso || '—');
    }
}

function isLowStockNotification(n) {
    const title = String(n?.title || '').toLowerCase();
    return title.includes('low stock');
}

async function loadNotifications() {
    const spinner = document.getElementById('loadingSpinner');

    try {
        const res = await fetch(`${API_BASE_URL}/notifications`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        allNotifications = await res.json();
        renderTable();
    } catch (err) {
        if (spinner) spinner.textContent = 'Failed to load notifications. Is the backend running?';
        showAlert('Failed to load notifications.', 'error');
    }
}

function renderTable() {
    const spinner = document.getElementById('loadingSpinner');
    const table = document.getElementById('notificationsTable');
    const tbody = document.getElementById('notificationsTableBody');
    const emptyState = document.getElementById('emptyState');

    if (spinner) spinner.style.display = 'none';

    const lowStock = (allNotifications || []).filter(isLowStockNotification);

    if (!lowStock.length) {
        if (table) table.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';
    if (table) table.style.display = 'table';

    if (!tbody) return;

    tbody.innerHTML = '';

    lowStock
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .forEach(n => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escHtml(toNiceDate(n.createdAt))}</td>
                <td><span class="status-badge status-pending">${escHtml(n.title || 'Low Stock')}</span></td>
                <td>${escHtml(n.message || '')}</td>
            `;
            tbody.appendChild(tr);
        });
}

loadNotifications();
