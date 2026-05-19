(async function() {
    const API_BASE_URL = 'http://localhost:5211/api';
    const token = localStorage.getItem('token');

    const authGuardScript = document.querySelector('script[src*="authGuard.js"]');
    const authBase = authGuardScript
        ? authGuardScript.getAttribute('src').replace(/authGuard\.js(\?.*)?$/, '')
        : '../../';

    function loginUrl() {
        return authBase + 'auth/login.html';
    }

    function redirectForRole(role) {
        const path = window.location.pathname;
        const inCustomerHtml = path.includes('/customer/html/');
        const inAdminHtml = path.includes('/admin/html/');

        if (role === 'Admin') {
            if (inAdminHtml) {
                window.location.href = 'dashboard.html';
            } else if (inCustomerHtml) {
                window.location.href = '../../admin/html/dashboard.html';
            } else {
                window.location.href = '../admin/html/dashboard.html';
            }
        } else if (role === 'Staff') {
            window.location.href = inCustomerHtml ? '../../staff/html/sales.html' : '../staff/html/sales.html';
        } else {
            window.location.href = inCustomerHtml ? 'my-vehicles.html' : '../customer/html/my-vehicles.html';
        }
    }

    if (!token) {
        window.location.href = loginUrl();
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            localStorage.removeItem('token');
            window.location.href = loginUrl();
            return;
        }

        const user = await response.json();

        const scriptTag = document.querySelector('script[src*="authGuard.js"]');
        const requiredRole = scriptTag ? scriptTag.getAttribute('data-required-role') : null;

        if (requiredRole && (!user.roles || !user.roles.includes(requiredRole))) {
            if (user.roles.includes('Admin')) {
                redirectForRole('Admin');
            } else if (user.roles.includes('Staff')) {
                redirectForRole('Staff');
            } else {
                redirectForRole('Customer');
            }
        }
    } catch (error) {
        console.error("Auth verification failed", error);
        localStorage.removeItem('token');
        window.location.href = loginUrl();
    }
})();

window.logout = function() {
    const authGuardScript = document.querySelector('script[src*="authGuard.js"]');
    const authBase = authGuardScript
        ? authGuardScript.getAttribute('src').replace(/authGuard\.js(\?.*)?$/, '')
        : '../../';
    localStorage.removeItem('token');
    window.location.href = authBase + 'auth/login.html';
};

// Automatically disable background scrolling when any modal overlay is shown
document.addEventListener('DOMContentLoaded', () => {
    function updateBodyScroll() {
        const activeModal = document.querySelector('.modal-overlay.show, .confirm-overlay.show');
        if (activeModal) {
            document.body.classList.add('no-scroll');
        } else {
            document.body.classList.remove('no-scroll');
        }
    }

    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                const target = mutation.target;
                if (target.classList.contains('modal-overlay') || target.classList.contains('confirm-overlay')) {
                    updateBodyScroll();
                }
            }
        });
    });

    observer.observe(document.body, {
        attributes: true,
        subtree: true,
        attributeFilter: ['class']
    });

    updateBodyScroll();
});