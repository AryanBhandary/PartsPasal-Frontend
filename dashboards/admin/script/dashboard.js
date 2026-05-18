const API_BASE_URL = 'http://localhost:5211/api';

const REPORT_TYPES = ['daily', 'monthly', 'yearly'];
const CHART_IDS = {
    daily: 'dailyChart',
    monthly: 'monthlyChart',
    yearly: 'yearlyChart'
};

const charts = {
    daily: null,
    monthly: null,
    yearly: null
};

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.download-csv-btn').forEach(btn => {
        btn.addEventListener('click', () => downloadReport(btn.dataset.type, btn));
    });

    loadAllReports();
});

function getToken() {
    return localStorage.getItem('token');
}

function buildUrl(type, download) {
    const params = new URLSearchParams({
        type,
        format: download ? 'csv' : 'json'
    });
    return API_BASE_URL + '/admin/reports/financial?' + params.toString();
}

function setStatus(message, type) {
    const statusEl = document.getElementById('reportStatus');
    statusEl.textContent = message;
    statusEl.className = 'status-message' + (type ? ' ' + type : '');
}

async function fetchReport(type) {
    const token = getToken();
    if (!token) throw new Error('You are not logged in.');

    const response = await fetch(buildUrl(type, false), {
        headers: { Authorization: 'Bearer ' + token }
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Request failed (' + response.status + ')');
    }

    return response.json();
}

async function loadAllReports() {
    setStatus('Loading reports...', '');

    try {
        const reports = await Promise.all(REPORT_TYPES.map(type => fetchReport(type)));

        // Fetch store average rating
        const token = getToken();
        let averageRating = '—';
        try {
            const ratingResponse = await fetch(`${API_BASE_URL}/storereview/average`, {
                headers: { Authorization: 'Bearer ' + token }
            });
            if (ratingResponse.ok) {
                const ratingData = await ratingResponse.json();
                averageRating = ratingData.averageRating || '—';
            }
        } catch (ratingErr) {
            console.error('Failed to load average rating:', ratingErr);
        }

        // Set top-right rating display in page-header
        const ratingEl = document.getElementById('adminStoreRating');
        if (ratingEl) {
            if (averageRating && averageRating.includes('⭐')) {
                const numPart = averageRating.replace('⭐', '').trim();
                ratingEl.innerHTML = `<span class="star-icon gold" style="width: 22px; height: 22px; margin-right: 6px;"></span><span style="font-size: 20px; font-weight: 700; color: #fff; vertical-align: middle;">${numPart}</span>`;
            } else {
                ratingEl.innerHTML = `<span style="color: #64748b; font-size: 14px; font-weight: 500;">No ratings yet</span>`;
            }
        }

        REPORT_TYPES.forEach((type, index) => {
            renderChart(type, reports[index]);
        });

        renderSummary(reports[2]);
        setStatus('', '');
    } catch (error) {
        setStatus(error.message || 'Failed to load reports.', 'error');
    }
}

async function downloadReport(type, button) {
    const token = getToken();
    if (!token) {
        setStatus('You are not logged in.', 'error');
        return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Downloading...';

    try {
        const response = await fetch(buildUrl(type, true), {
            headers: { Authorization: 'Bearer ' + token }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText || 'Download failed (' + response.status + ')');
        }

        const blob = await response.blob();
        const disposition = response.headers.get('Content-Disposition') || '';
        const fileName = parseFileName(disposition) || 'financial-' + type + '.csv';
        triggerDownload(blob, fileName);
        setStatus('Downloaded ' + type + ' report.', 'success');
    } catch (error) {
        setStatus(error.message || 'Failed to download report.', 'error');
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
}

function parseFileName(disposition) {
    const match = disposition.match(/filename="?([^";]+)"?/i);
    return match ? match[1] : null;
}

function triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function formatMoney(value) {
    return 'Rs. ' + Number(value || 0).toLocaleString('en-NP', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function renderSummary(yearlyReport) {
    const summary = document.getElementById('reportSummary');
    summary.innerHTML = [
        statCard('Total Sales', formatMoney(yearlyReport.totalSales)),
        statCard('Total Purchases', formatMoney(yearlyReport.totalPurchases)),
        statCard('Total Credit Amount', formatMoney(yearlyReport.totalCredit)),
        statCard('Sales Invoices', yearlyReport.salesInvoiceCount),
        statCard('Purchase Invoices', yearlyReport.purchaseInvoiceCount)
    ].join('');
}

function statCard(label, value) {
    return [
        '<div class="stat-card">',
        '<div class="stat-label">', label, '</div>',
        '<div class="stat-value">', value, '</div>',
        '</div>'
    ].join('');
}

function getChartOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                labels: { color: '#94a3b8' }
            }
        },
        scales: {
            x: {
                ticks: { color: '#94a3b8', maxRotation: 45, minRotation: 0 },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            },
            y: {
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            }
        }
    };
}

function renderChart(type, report) {
    const breakdown = report.breakdown || [];
    const labels = breakdown.map(row => row.label);
    const salesData = breakdown.map(row => row.salesTotal);
    const purchaseData = breakdown.map(row => row.purchaseTotal);
    const isDailyLineChart = type === 'daily';

    if (charts[type]) {
        charts[type].destroy();
    }

    const canvas = document.getElementById(CHART_IDS[type]);

    if (isDailyLineChart) {
        charts[type] = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Sales',
                        data: salesData,
                        borderColor: '#22d3ee',
                        backgroundColor: 'rgba(34, 211, 238, 0.12)',
                        fill: true,
                        tension: 0.3,
                        pointBackgroundColor: '#22d3ee'
                    },
                    {
                        label: 'Purchases',
                        data: purchaseData,
                        borderColor: '#fb923c',
                        backgroundColor: 'rgba(251, 146, 60, 0.12)',
                        fill: true,
                        tension: 0.3,
                        pointBackgroundColor: '#fb923c'
                    }
                ]
            },
            options: getChartOptions()
        });
        return;
    }

    charts[type] = new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Sales',
                    data: salesData,
                    backgroundColor: 'rgba(34, 211, 238, 0.7)',
                    borderColor: '#22d3ee',
                    borderWidth: 1
                },
                {
                    label: 'Purchases',
                    data: purchaseData,
                    backgroundColor: 'rgba(251, 146, 60, 0.7)',
                    borderColor: '#fb923c',
                    borderWidth: 1
                }
            ]
        },
        options: getChartOptions()
    });
}
