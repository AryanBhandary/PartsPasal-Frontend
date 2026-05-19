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
        renderFeed();
    } catch (err) {
        if (spinner) spinner.textContent = 'Failed to load notifications. Is the backend running?';
        showAlert('Failed to load notifications.', 'error');
    }
}

function formatDayHeading(date) {
    try {
        const parts = new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).formatToParts(date);
        const day = parts.find(p => p.type === 'day')?.value || '';
        const month = parts.find(p => p.type === 'month')?.value || '';
        const year = parts.find(p => p.type === 'year')?.value || '';
        return `${day} ${month}, ${year}`.trim();
    } catch {
        return '—';
    }
}

function dayKey(date) {
    try {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    } catch {
        return 'unknown';
    }
}

function formatTimeAgo(iso) {
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    if (!Number.isFinite(diffMs)) return '—';

    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}min ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;

    return formatDayHeading(d);
}

function renderFeed() {
    const spinner = document.getElementById('loadingSpinner');
    const feed = document.getElementById('notificationsFeed');
    const emptyState = document.getElementById('emptyState');

    if (spinner) spinner.style.display = 'none';

    const lowStock = (allNotifications || []).filter(isLowStockNotification);

    if (!lowStock.length) {
        if (feed) feed.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';
    if (feed) feed.style.display = 'block';

    if (!feed) return;

    feed.innerHTML = '';

    const sorted = lowStock
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const groups = new Map();
    for (const n of sorted) {
        const created = new Date(n.createdAt);
        const key = dayKey(created);
        if (!groups.has(key)) groups.set(key, { created, items: [] });
        groups.get(key).items.push(n);
    }

    for (const { created, items } of groups.values()) {
        const section = document.createElement('section');
        section.className = 'notification-day';

        const heading = document.createElement('h2');
        heading.className = 'notification-day-title';
        heading.textContent = formatDayHeading(created);
        section.appendChild(heading);

        const list = document.createElement('div');
        list.className = 'notification-list';

        for (const n of items) {
            const card = document.createElement('div');
            card.className = 'notification-card';
            card.innerHTML = `
                <div class="notification-avatar" aria-hidden="true">SYS</div>
                <div class="notification-content">
                    <div class="notification-row">
                        <div class="notification-title">Low Stock</div>
                        <div class="notification-time">${escHtml(formatTimeAgo(n.createdAt))}</div>
                    </div>
                    <div class="notification-message">${escHtml(n.message || '')}</div>
                </div>
            `;
            list.appendChild(card);
        }

        section.appendChild(list);
        feed.appendChild(section);
    }
}

loadNotifications();
