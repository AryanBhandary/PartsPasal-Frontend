const API_BASE_URL = 'http://localhost:5211/api';

// Utility function to show messages
function showMessage(elementId, message, isError = false) {
    const msgElement = document.getElementById(elementId);
    if (!msgElement) return;

    msgElement.textContent = message;
    msgElement.className = isError ? 'msg-error' : 'msg-success';
    msgElement.style.display = 'block';
}

// Handle Login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const msgContainer = 'authMessage';

        showMessage(msgContainer, 'Logging in...', false);

        try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                showMessage(msgContainer, 'Login successful! Verifying role...', false);
                localStorage.setItem('token', data.token);

                // Fetch user profile to get roles
                try {
                    const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
                        headers: {
                            'Authorization': `Bearer ${data.token}`
                        }
                    });

                    if (meResponse.ok) {
                        const user = await meResponse.json();
                        if (user.roles && user.roles.includes('Admin')) {
                            window.location.href = '../dashboards/admin/html/dashboard.html';
                        } else if (user.roles && user.roles.includes('Staff')) {
                            window.location.href = '../dashboards/staff/html/sales.html';
                        } else {
                            window.location.href = '../dashboards/customer/html/my-vehicles.html';
                        }
                    } else {
                        showMessage(msgContainer, 'Failed to retrieve user profile.', true);
                    }
                } catch (roleError) {
                    showMessage(msgContainer, 'Error determining user role.', true);
                }
            } else {
                showMessage(msgContainer, data.message || 'Login failed', true);
            }
        } catch (error) {
            showMessage(msgContainer, 'Network error. Make sure the backend is running.', true);
        }
    });
}

// Handle Registration
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('name').value;
        const email = document.getElementById('email').value;
        const phone = document.getElementById('phone').value;
        const password = document.getElementById('password').value;
        const msgContainer = 'authMessage';

        showMessage(msgContainer, 'Registering...', false);

        try {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name, email, phone, password })
            });

            const data = await response.json();

            if (response.ok) {
                showMessage(msgContainer, 'Registration successful! You can now sign in.', false);
                registerForm.reset();
            } else {
                let errorMsg = data.message || 'Registration failed';
                if (data.errors) {
                    const firstError = Object.values(data.errors)[0][0];
                    errorMsg = firstError;
                }
                showMessage(msgContainer, errorMsg, true);
            }
        } catch (error) {
            showMessage(msgContainer, 'Network error. Make sure the backend is running.', true);
        }
    });
}
