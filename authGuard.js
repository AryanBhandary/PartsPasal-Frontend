(async function() {
    const API_BASE_URL = 'https://localhost:7176/api';
    const token = localStorage.getItem('token');
    
    if (!token) {
        window.location.href = '../../auth/login.html';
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
            window.location.href = '../../auth/login.html';
            return;
        }

        const user = await response.json();
        
        // Find the required role for this page
        const scriptTag = document.querySelector('script[src*="authGuard.js"]');
        const requiredRole = scriptTag ? scriptTag.getAttribute('data-required-role') : null;
        
        if (requiredRole && (!user.roles || !user.roles.includes(requiredRole))) {
            // User does not have the required role for this page, redirect to their proper dashboard
            if (user.roles.includes('Admin')) {
                window.location.href = '../admin/dashboard.html';
            } else if (user.roles.includes('Staff')) {
                window.location.href = '../staff/sales.html';
            } else {
                window.location.href = '../customer/my-vehicles.html';
            }
        }
    } catch (error) {
        console.error("Auth verification failed", error);
        localStorage.removeItem('token');
        window.location.href = '../../auth/login.html';
    }
})();

// Global logout function
window.logout = function() {
    localStorage.removeItem('token');
    window.location.href = '../../auth/login.html';
}
