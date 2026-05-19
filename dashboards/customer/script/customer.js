const API_BASE_URL = 'http://localhost:5211/api';
const token = localStorage.getItem('token');

function showAlert(message, type, duration = 5000) {
    const box = document.getElementById('alertBox');
    if (!box) return;
    box.textContent = message;
    box.className = 'alert-box alert-' + type;
    box.style.display = 'block';
    setTimeout(() => { box.style.display = 'none'; }, duration);
}

function getStatusClass(status) {
    const s = status.toLowerCase().replace(/\s+/g, '');
    if (s === 'scheduled' || s === 'pending') return 'status-pending';
    if (s === 'confirmed' || s === 'completed' || s === 'approved' || s === 'fulfilled') return 'status-confirmed';
    if (s === 'cancelled' || s === 'rejected') return 'status-cancelled';
    if (s === 'inprogress') return 'status-inprogress';
    return 'status-pending';
}

function getPartRequestStatusClass(status) {
    const s = status.toLowerCase().replace(/\s+/g, '');
    if (s === 'requested' || s === 'pending') return 'status-pending';
    if (s === 'ordered' || s === 'inprogress') return 'status-inprogress';
    if (s === 'arrived' || s === 'approved' || s === 'fulfilled' || s === 'completed') return 'status-confirmed';
    if (s === 'cancelled' || s === 'rejected') return 'status-cancelled';
    return 'status-pending';
}

function getInitials(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/)
        .map(w => w[0].toUpperCase())
        .slice(0, 2)
        .join('');
}

const page = document.body.dataset.page;


if (page === 'my-vehicles') {
    let deleteVehicleId = null;

    async function loadVehicles() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('vehiclesTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'none';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/vehicles`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to load vehicles.');

            const vehicles = await response.json();
            document.getElementById('loadingState').style.display = 'none';

            if (vehicles.length === 0) {
                document.getElementById('emptyState').style.display = 'block';
                return;
            }

            document.getElementById('vehiclesTable').style.display = 'block';
            const tbody = document.getElementById('vehiclesBody');
            tbody.innerHTML = '';

            vehicles.forEach(v => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                        <td>${v.licensePlate}</td>
                        <td>${v.model}</td>
                        <td>${v.year}</td>
                        <td>${v.vin || '—'}</td>
                        <td>${v.mileage.toLocaleString()} km</td>
                        <td>${v.lastServiceDate ? new Date(v.lastServiceDate).toLocaleDateString() : '—'}</td>
                        <td>
                            <div class="table-actions">
                                <button class="btn-secondary btn-sm" onclick="openEditModal(${v.id})">Edit</button>
                                <button class="btn-danger btn-sm" onclick="openConfirm(${v.id})">Delete</button>
                            </div>
                        </td>
                    `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    function openAddModal() {
        document.getElementById('modalTitle').textContent = 'Add Vehicle';
        document.getElementById('submitBtn').textContent = 'Add Vehicle';
        document.getElementById('vehicleForm').reset();
        document.getElementById('vehicleId').value = '';
        document.getElementById('vehicleModal').classList.add('show');
    }

    async function openEditModal(id) {
        try {
            const response = await fetch(`${API_BASE_URL}/customer/vehicles`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const vehicles = await response.json();
            const v = vehicles.find(x => x.id === id);
            if (!v) return showAlert('Vehicle not found.', 'error');

            document.getElementById('modalTitle').textContent = 'Edit Vehicle';
            document.getElementById('submitBtn').textContent = 'Update Vehicle';
            document.getElementById('vehicleId').value = v.id;
            document.getElementById('licensePlate').value = v.licensePlate;
            document.getElementById('model').value = v.model;
            document.getElementById('year').value = v.year;
            document.getElementById('mileage').value = v.mileage;
            document.getElementById('vin').value = v.vin || '';
            document.getElementById('lastServiceDate').value = v.lastServiceDate ? v.lastServiceDate.split('T')[0] : '';
            document.getElementById('vehicleModal').classList.add('show');
        } catch (error) {
            showAlert('Failed to load vehicle data.', 'error');
        }
    }

    function closeModal() {
        document.getElementById('vehicleModal').classList.remove('show');
    }

    async function handleVehicleSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('vehicleId').value;
        const isEdit = !!id;

        const body = {
            licensePlate: document.getElementById('licensePlate').value.trim(),
            model: document.getElementById('model').value.trim(),
            year: parseInt(document.getElementById('year').value),
            mileage: parseInt(document.getElementById('mileage').value),
            vin: document.getElementById('vin').value.trim() || null,
            lastServiceDate: document.getElementById('lastServiceDate').value || null
        };

        if (!body.licensePlate || !body.model) {
            return showAlert('License Plate and Model are required.', 'error');
        }
        if (!body.vin) {
            return showAlert('VIN is required.', 'error');
        }
        if (isNaN(body.year) || body.year < 1900 || body.year > 2100) {
            return showAlert('Please enter a valid year between 1900 and 2100.', 'error');
        }
        if (isNaN(body.mileage) || body.mileage < 0) {
            return showAlert('Please enter a valid mileage (0 or more).', 'error');
        }

        if (body.lastServiceDate) {
            const serviceDate = new Date(body.lastServiceDate);
            const today = new Date();
            today.setHours(23, 59, 59, 999); // Set time to end of day to avoid timezone/current time mismatch
            if (serviceDate > today) {
                return showAlert('Last service date cannot be in the future.', 'error');
            }
            if (serviceDate.getFullYear() < body.year) {
                return showAlert(`Last service date cannot be before the vehicle's model year (${body.year}).`, 'error');
            }
        }

        const submitBtn = document.getElementById('submitBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = isEdit ? 'Updating...' : 'Adding...';

        try {
            const url = isEdit ? `${API_BASE_URL}/customer/vehicles/${id}` : `${API_BASE_URL}/customer/vehicles`;
            const method = isEdit ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || (isEdit ? 'Vehicle updated.' : 'Vehicle added.'), 'success');
                closeModal();
                loadVehicles();
            } else {
                let errorMsg = data.message || 'Operation failed.';
                if (data.errors) {
                    const firstError = Object.values(data.errors)[0][0];
                    errorMsg = firstError;
                }
                showAlert(errorMsg, 'error');
            }
        } catch (error) {
            showAlert('Network error. Make sure the backend is running.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = isEdit ? 'Update Vehicle' : 'Add Vehicle';
        }
    }

    function openConfirm(id) {
        deleteVehicleId = id;
        document.getElementById('confirmOverlay').classList.add('show');
    }

    function closeConfirm() {
        deleteVehicleId = null;
        document.getElementById('confirmOverlay').classList.remove('show');
    }

    async function confirmDelete() {
        if (!deleteVehicleId) return;
        try {
            const response = await fetch(`${API_BASE_URL}/customer/vehicles/${deleteVehicleId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || 'Vehicle deleted.', 'success');
                closeConfirm();
                loadVehicles();
            } else {
                showAlert(data.message || 'Failed to delete vehicle.', 'error');
                closeConfirm();
            }
        } catch (error) {
            showAlert('Network error.', 'error');
            closeConfirm();
        }
    }

    // Expose functions to the window context so inline event handlers can access them
    window.openAddModal = openAddModal;
    window.openEditModal = openEditModal;
    window.closeModal = closeModal;
    window.handleVehicleSubmit = handleVehicleSubmit;
    window.openConfirm = openConfirm;
    window.closeConfirm = closeConfirm;
    window.confirmDelete = confirmDelete;

    // Load on page ready
    loadVehicles();
}


if (page === 'book-appointment') {
    let cancelAppointmentId = null;
    let vehiclesCache = [];

    // ── Flatpickr instance ──────────────────────────────────────
    let datePicker = null;

    function initDatePicker(selectedDate = null) {
        if (datePicker) {
            datePicker.destroy();
            datePicker = null;
        }

        // Minimum = now + 5 minutes buffer so the UTC comparison always passes
        const minDate = new Date();
        minDate.setMinutes(minDate.getMinutes() + 5);

        datePicker = flatpickr('#appointmentDateDisplay', {
            enableTime: true,
            dateFormat: 'D, d M Y  ·  h:i K',   // display format (pretty)
            minDate: minDate,
            minuteIncrement: 15,
            defaultHour: 9,
            defaultMinute: 0,
            disableMobile: true,
            defaultDate: selectedDate || null,
            // Prevent the required validation from complaining on empty
            onChange: function (selectedDates) {
                if (selectedDates.length > 0) {
                    document.getElementById('appointmentDateDisplay').setCustomValidity('');
                }
            }
        });
    }

    // ── Alerts ─────────────────────────────────────────────────

    // ── Load vehicles for the dropdown ─────────────────────────
    async function loadVehiclesDropdown() {
        try {
            const response = await fetch(`${API_BASE_URL}/customer/vehicles`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                vehiclesCache = await response.json();
                const select = document.getElementById('vehicleId');
                select.innerHTML = '<option value="">-- Choose a vehicle --</option>';
                vehiclesCache.forEach(v => {
                    const opt = document.createElement('option');
                    opt.value = v.id;
                    opt.textContent = `${v.model} (${v.licensePlate})`;
                    select.appendChild(opt);
                });
            }
        } catch (error) {
            console.error('Failed to load vehicles for dropdown.');
        }
    }

    // ── Load appointments table ─────────────────────────────────
    async function loadAppointments() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('appointmentsTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'none';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/appointments`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to load appointments.');

            const appointments = await response.json();
            document.getElementById('loadingState').style.display = 'none';

            if (appointments.length === 0) {
                document.getElementById('emptyState').style.display = 'block';
                return;
            }

            document.getElementById('appointmentsTable').style.display = 'block';
            const tbody = document.getElementById('appointmentsBody');
            tbody.innerHTML = '';

            appointments.forEach(a => {
                const tr = document.createElement('tr');
                const statusClass = getStatusClass(a.status);
                // Backend enum value is 'Scheduled' (not 'Pending')
                const canEdit = a.status.toLowerCase() === 'scheduled';

                // Find vehicle label from cache
                const vehicle = vehiclesCache.find(v => v.id === a.vehicleId);
                const vehicleLabel = vehicle
                    ? `${vehicle.model} (${vehicle.licensePlate})`
                    : `#${a.vehicleId}`;

                tr.innerHTML = `
                        <td>#${a.id}</td>
                        <td>${vehicleLabel}</td>
                        <td>${new Date(a.appointmentDate).toLocaleString()}</td>
                        <td>${a.description || '—'}</td>
                        <td><span class="status-badge ${statusClass}">${a.status}</span></td>
                        <td>
                            <div class="table-actions">
                                ${canEdit ? `<button class="btn-secondary btn-sm" onclick="openEditModal(${a.id})">Edit</button>` : ''}
                                ${canEdit ? `<button class="btn-danger btn-sm" onclick="openConfirm(${a.id})">Cancel</button>` : ''}
                            </div>
                        </td>
                    `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    // ── Open Add Modal ──────────────────────────────────────────
    function openAddModal() {
        if (vehiclesCache.length === 0) {
            showAlert('Please add a vehicle first before booking an appointment.', 'error');
            return;
        }
        document.getElementById('modalTitle').textContent = 'Book Appointment';
        document.getElementById('submitBtn').textContent = 'Book Appointment';
        document.getElementById('appointmentForm').reset();
        document.getElementById('appointmentId').value = '';
        document.getElementById('vehicleSelectGroup').style.display = 'flex';
        document.getElementById('appointmentDateDisplay').value = '';

        initDatePicker();
        document.getElementById('appointmentModal').classList.add('show');
    }

    // ── Open Edit Modal ─────────────────────────────────────────
    async function openEditModal(id) {
        try {
            const response = await fetch(`${API_BASE_URL}/customer/appointments`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const appointments = await response.json();
            const a = appointments.find(x => x.id === id);
            if (!a) return showAlert('Appointment not found.', 'error');

            document.getElementById('modalTitle').textContent = 'Edit Appointment';
            document.getElementById('submitBtn').textContent = 'Update Appointment';
            document.getElementById('appointmentId').value = a.id;
            document.getElementById('vehicleId').value = a.vehicleId;
            document.getElementById('vehicleSelectGroup').style.display = 'none';
            document.getElementById('description').value = a.description || '';

            // Pre-populate the picker with the existing date (UTC → local)
            const existingDate = new Date(a.appointmentDate);
            initDatePicker(existingDate);

            document.getElementById('appointmentModal').classList.add('show');
        } catch (error) {
            showAlert('Failed to load appointment data.', 'error');
        }
    }

    function closeModal() {
        document.getElementById('appointmentModal').classList.remove('show');
        if (datePicker) {
            datePicker.destroy();
            datePicker = null;
        }
    }

    // ── Submit Handler ──────────────────────────────────────────
    async function handleAppointmentSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('appointmentId').value;
        const isEdit = !!id;

        // Get the selected date from Flatpickr
        const selectedDates = datePicker ? datePicker.selectedDates : [];
        if (selectedDates.length === 0) {
            return showAlert('Please select an appointment date and time.', 'error');
        }

        const localDate = selectedDates[0];

        // Double-check it's actually in the future (guard against edge cases)
        if (localDate <= new Date()) {
            return showAlert('Appointment date must be in the future.', 'error');
        }

        // ✅ Fix: send UTC ISO string so backend DateTime.UtcNow comparison works correctly
        const appointmentDate = localDate.toISOString();
        const description = document.getElementById('description').value.trim() || null;

        const submitBtn = document.getElementById('submitBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = isEdit ? 'Updating...' : 'Booking...';

        try {
            let url, method, body;

            if (isEdit) {
                url = `${API_BASE_URL}/customer/appointments/${id}`;
                method = 'PUT';
                body = { appointmentDate, description };
            } else {
                const vehicleId = parseInt(document.getElementById('vehicleId').value);
                if (!vehicleId) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Book Appointment';
                    return showAlert('Please select a vehicle.', 'error');
                }
                url = `${API_BASE_URL}/customer/book-appointment`;
                method = 'POST';
                body = { vehicleId, appointmentDate, description };
            }

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || (isEdit ? 'Appointment updated.' : 'Appointment booked!'), 'success');
                closeModal();
                loadAppointments();
            } else {
                let errorMsg = data.message || 'Operation failed.';
                if (data.errors) {
                    const firstError = Object.values(data.errors)[0][0];
                    errorMsg = firstError;
                }
                showAlert(errorMsg, 'error');
            }
        } catch (error) {
            showAlert('Network error. Make sure the backend is running.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = isEdit ? 'Update Appointment' : 'Book Appointment';
        }
    }

    // ── Cancel Confirm ──────────────────────────────────────────
    function openConfirm(id) {
        cancelAppointmentId = id;
        document.getElementById('confirmOverlay').classList.add('show');
    }

    function closeConfirm() {
        cancelAppointmentId = null;
        document.getElementById('confirmOverlay').classList.remove('show');
    }

    async function confirmCancel() {
        if (!cancelAppointmentId) return;
        try {
            const response = await fetch(`${API_BASE_URL}/customer/appointments/${cancelAppointmentId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || 'Appointment cancelled.', 'success');
                closeConfirm();
                loadAppointments();
            } else {
                showAlert(data.message || 'Failed to cancel appointment.', 'error');
                closeConfirm();
            }
        } catch (error) {
            showAlert('Network error.', 'error');
            closeConfirm();
        }
    }

    // Expose functions to the window context so inline event handlers can access them
    window.openAddModal = openAddModal;
    window.openEditModal = openEditModal;
    window.closeModal = closeModal;
    window.handleAppointmentSubmit = handleAppointmentSubmit;
    window.openConfirm = openConfirm;
    window.closeConfirm = closeConfirm;
    window.confirmCancel = confirmCancel;

    // Load on page ready
    async function initBookAppointment() {
        await loadVehiclesDropdown();
        await loadAppointments();
    }
    initBookAppointment();
}

if (page === 'purchase-history') {
    let customerPurchasesCache = [];
    let historyData = null;
    let purchasesPage = 1;
    let appointmentsPage = 1;
    let partRequestsPage = 1;
    const pageSize = 5;

    async function loadHistory() {
        document.getElementById('loadingState').style.display = 'block';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/history`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to load history.');

            historyData = await response.json();
            customerPurchasesCache = historyData.purchases || [];
            document.getElementById('loadingState').style.display = 'none';

            const hasPurchases = historyData.purchases && historyData.purchases.length > 0;
            const hasAppointments = historyData.appointments && historyData.appointments.length > 0;
            const hasPartRequests = historyData.partRequests && historyData.partRequests.length > 0;

            if (!hasPurchases && !hasAppointments && !hasPartRequests) {
                document.getElementById('emptyState').style.display = 'block';
                return;
            }

            // Stats
            document.getElementById('statsRow').style.display = 'grid';
            document.getElementById('totalPurchases').textContent = historyData.purchases ? historyData.purchases.length : 0;
            document.getElementById('totalVehicles').textContent = historyData.vehicles ? historyData.vehicles.length : 0;
            document.getElementById('totalAppointments').textContent = historyData.appointments ? historyData.appointments.length : 0;

            let totalSpent = 0;
            let creditAmount = 0;
            if (historyData.purchases) {
                historyData.purchases.forEach(p => {
                    if (p.isPaid) {
                        totalSpent += p.finalAmount;
                    } else {
                        creditAmount += p.finalAmount;
                    }
                });
            }
            document.getElementById('totalSpent').textContent = 'Rs. ' + totalSpent.toLocaleString();
            document.getElementById('creditAmount').textContent = 'Rs. ' + creditAmount.toLocaleString();

            purchasesPage = 1;
            appointmentsPage = 1;
            partRequestsPage = 1;

            renderHistoryTables();
        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    function renderHistoryTables() {
        if (!historyData) return;

        const hasPurchases = historyData.purchases && historyData.purchases.length > 0;
        const hasAppointments = historyData.appointments && historyData.appointments.length > 0;
        const hasPartRequests = historyData.partRequests && historyData.partRequests.length > 0;

        // 1. Render Purchases Table
        if (hasPurchases) {
            document.getElementById('purchasesSection').style.display = 'block';
            const tbody = document.getElementById('purchasesBody');
            tbody.innerHTML = '';

            const totalPurchases = historyData.purchases.length;
            const sortedPurchases = [...historyData.purchases].sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate));
            const startIndex = (purchasesPage - 1) * pageSize;
            const endIndex = Math.min(startIndex + pageSize, totalPurchases);
            const pageItems = sortedPurchases.slice(startIndex, endIndex);

            pageItems.forEach(p => {
                let partsHtml = '—';
                if (p.items && p.items.length > 0) {
                    partsHtml = p.items.map(item =>
                        `<span style="display:block;">
                                <strong>${item.partName}</strong>
                            </span>`
                    ).join('');
                }
                const tr = document.createElement('tr');
                tr.innerHTML = `
                        <td>#${p.id}</td>
                        <td>${new Date(p.saleDate).toLocaleDateString()}</td>
                        <td style="max-width:240px;">${partsHtml}</td>
                        <td>Rs. ${p.totalAmount.toLocaleString()}</td>
                        <td>Rs. ${p.discountAmount.toLocaleString()}</td>
                        <td>Rs. ${p.finalAmount.toLocaleString()}</td>
                        <td><span class="status-badge ${p.isPaid ? 'status-paid' : 'status-pending'}">${p.isPaid ? 'Paid' : 'Unpaid'}</span></td>
                        <td>
                            <button class="btn-secondary btn-sm" onclick="viewHistoryInvoice(${p.id})">View</button>
                        </td>
                    `;
                tbody.appendChild(tr);
            });

            const totalPages = Math.ceil(totalPurchases / pageSize) || 1;
            const paginationDiv = document.getElementById('purchasesPagination');
            paginationDiv.className = 'customer-header-pagination';
            paginationDiv.innerHTML = `
                    <div class="pagination-info">Showing <strong>${startIndex + 1}-${endIndex}</strong> of <strong>${totalPurchases}</strong> purchases</div>
                    <div class="pagination-btn-group">
                        <button class="pagination-btn" id="purPrevBtn" ${purchasesPage === 1 ? 'disabled' : ''}>Prev</button>
                        <button class="pagination-btn" id="purNextBtn" ${purchasesPage === totalPages ? 'disabled' : ''}>Next</button>
                    </div>
                `;

            document.getElementById('purPrevBtn').onclick = () => {
                if (purchasesPage > 1) {
                    purchasesPage--;
                    renderHistoryTables();
                }
            };
            document.getElementById('purNextBtn').onclick = () => {
                if (purchasesPage < totalPages) {
                    purchasesPage++;
                    renderHistoryTables();
                }
            };
        } else {
            document.getElementById('purchasesSection').style.display = 'none';
        }

        // 2. Render Appointments Table
        if (hasAppointments) {
            const vehicleMap = {};
            if (historyData.vehicles) {
                historyData.vehicles.forEach(v => {
                    vehicleMap[v.id] = `${v.model} (${v.licensePlate})`;
                });
            }

            document.getElementById('appointmentsSection').style.display = 'block';
            const tbody = document.getElementById('appointmentsHistBody');
            tbody.innerHTML = '';

            const totalAppointments = historyData.appointments.length;
            const sortedApps = [...historyData.appointments].sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate));
            const startIndex = (appointmentsPage - 1) * pageSize;
            const endIndex = Math.min(startIndex + pageSize, totalAppointments);
            const pageItems = sortedApps.slice(startIndex, endIndex);

            pageItems.forEach(a => {
                const vehicleLabel = vehicleMap[a.vehicleId] || `#${a.vehicleId}`;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                        <td>#${a.id}</td>
                        <td>${vehicleLabel}</td>
                        <td>${new Date(a.appointmentDate).toLocaleString()}</td>
                        <td>${a.description || '—'}</td>
                        <td><span class="status-badge ${getStatusClass(a.status)}">${a.status}</span></td>
                    `;
                tbody.appendChild(tr);
            });

            const totalPages = Math.ceil(totalAppointments / pageSize) || 1;
            const paginationDiv = document.getElementById('appointmentsPagination');
            paginationDiv.className = 'customer-header-pagination';
            paginationDiv.innerHTML = `
                    <div class="pagination-info">Showing <strong>${startIndex + 1}-${endIndex}</strong> of <strong>${totalAppointments}</strong> appointments</div>
                    <div class="pagination-btn-group">
                        <button class="pagination-btn" id="appPrevBtn" ${appointmentsPage === 1 ? 'disabled' : ''}>Prev</button>
                        <button class="pagination-btn" id="appNextBtn" ${appointmentsPage === totalPages ? 'disabled' : ''}>Next</button>
                    </div>
                `;

            document.getElementById('appPrevBtn').onclick = () => {
                if (appointmentsPage > 1) {
                    appointmentsPage--;
                    renderHistoryTables();
                }
            };
            document.getElementById('appNextBtn').onclick = () => {
                if (appointmentsPage < totalPages) {
                    appointmentsPage++;
                    renderHistoryTables();
                }
            };
        } else {
            document.getElementById('appointmentsSection').style.display = 'none';
        }

        // 3. Render Part Requests Table
        if (hasPartRequests) {
            document.getElementById('partRequestsSection').style.display = 'block';
            const tbody = document.getElementById('partReqHistBody');
            tbody.innerHTML = '';

            const totalRequests = historyData.partRequests.length;
            const sortedRequests = [...historyData.partRequests].sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));
            const startIndex = (partRequestsPage - 1) * pageSize;
            const endIndex = Math.min(startIndex + pageSize, totalRequests);
            const pageItems = sortedRequests.slice(startIndex, endIndex);

            pageItems.forEach(r => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                        <td>#${r.id}</td>
                        <td><strong>${r.partName}</strong></td>
                        <td>${r.description || '<span style="color:#888">—</span>'}</td>
                        <td>${new Date(r.requestDate).toLocaleDateString()}</td>
                        <td><span class="status-badge ${getPartRequestStatusClass(r.status)}">${r.status}</span></td>
                    `;
                tbody.appendChild(tr);
            });

            const totalPages = Math.ceil(totalRequests / pageSize) || 1;
            const paginationDiv = document.getElementById('partRequestsPagination');
            paginationDiv.className = 'customer-header-pagination';
            paginationDiv.innerHTML = `
                    <div class="pagination-info">Showing <strong>${startIndex + 1}-${endIndex}</strong> of <strong>${totalRequests}</strong> requests</div>
                    <div class="pagination-btn-group">
                        <button class="pagination-btn" id="reqPrevBtn" ${partRequestsPage === 1 ? 'disabled' : ''}>Prev</button>
                        <button class="pagination-btn" id="reqNextBtn" ${partRequestsPage === totalPages ? 'disabled' : ''}>Next</button>
                    </div>
                `;

            document.getElementById('reqPrevBtn').onclick = () => {
                if (partRequestsPage > 1) {
                    partRequestsPage--;
                    renderHistoryTables();
                }
            };
            document.getElementById('reqNextBtn').onclick = () => {
                if (partRequestsPage < totalPages) {
                    partRequestsPage++;
                    renderHistoryTables();
                }
            };
        } else {
            document.getElementById('partRequestsSection').style.display = 'none';
        }
    }

    // View invoice handler
    function viewHistoryInvoice(id) {
        const invoice = customerPurchasesCache.find(x => x.id === id);
        if (!invoice) return;

        const billBox = document.getElementById('invoiceBillContent');
        const dateStr = new Date(invoice.saleDate).toLocaleString();

        let itemsHtml = '';
        if (invoice.items && invoice.items.length > 0) {
            invoice.items.forEach(item => {
                const totalLine = item.salePrice * item.quantity;
                itemsHtml += `
                        <tr>
                            <td>${item.partName}</td>
                            <td style="text-align: center;">${item.quantity}</td>
                            <td style="text-align: right;">Rs. ${item.salePrice.toLocaleString()}</td>
                            <td style="text-align: right; font-weight: 500;">Rs. ${totalLine.toLocaleString()}</td>
                        </tr>
                    `;
            });
        }

        const serviceChargeAmount = 4000.00;
        const partsSubtotal = invoice.totalAmount - serviceChargeAmount;

        billBox.innerHTML = `
                <div class="invoice-header">
                    <div class="invoice-title">PARTS PASAL SERVICE CENTER</div>
                    <div style="font-size: 13px; color: #aaa; margin-top: 2px;">Receipt & Billing Statement</div>
                    <div class="invoice-meta">Date: ${dateStr} | Invoice ID: #${invoice.id}</div>
                </div>
                <div class="invoice-grid">
                    <div class="invoice-row">
                        <span class="invoice-label">Customer ID:</span>
                        <span class="invoice-value">#${invoice.customerId || 'You'}</span>
                    </div>
                    <div class="invoice-row">
                        <span class="invoice-label">Payment Status:</span>
                        <span class="invoice-value" style="font-weight: 700; color: ${invoice.isPaid ? '#10b981' : '#ef4444'}; text-transform: uppercase;">
                            ${invoice.isPaid ? 'Paid' : 'Credit'}
                        </span>
                    </div>
                </div>
                <table class="invoice-table">
                    <thead>
                        <tr>
                            <th>Item Description</th>
                            <th style="text-align: center; width: 60px;">Qty</th>
                            <th style="text-align: right; width: 100px;">Rate</th>
                            <th style="text-align: right; width: 100px;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsHtml || '<tr><td colspan="4" style="text-align:center;color:#666;padding:12px 0;">No parts used in service</td></tr>'}
                    </tbody>
                </table>
                <div class="invoice-summary">
                    <div class="summary-row">
                        <span class="summary-label">Parts Subtotal:</span>
                        <span class="summary-val">Rs. ${partsSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">Service Charge:</span>
                        <span class="summary-val">Rs. ${serviceChargeAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div class="summary-row" style="border-top: 1px solid #222; padding-top: 4px; margin-top: 4px;">
                        <span class="summary-label" style="font-weight: 500;">Total Amount:</span>
                        <span class="summary-val" style="font-weight: 500;">Rs. ${invoice.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div class="summary-row" style="color: #22c55e;">
                        <span class="summary-label" style="color: #22c55e;">Loyalty Discount (10%):</span>
                        <span class="summary-val">-${invoice.discountAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div class="summary-row" style="border-top: 1px solid #333; padding-top: 8px; margin-top: 4px; font-size: 15px; color: #22d3ee;">
                        <span class="summary-label" style="color: #22d3ee; font-weight: 600;">Grand Total:</span>
                        <span class="summary-val" style="color: #22d3ee; font-weight: 600;">Rs. ${invoice.finalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                </div>
                <div style="text-align: center; font-size: 11px; color: #666; margin-top: 24px; border-top: 1px dashed #222; padding-top: 16px;">
                    Thank you for choosing Parts Pasal!<br>Drive safe and visit us again.
                </div>
            `;

        document.getElementById('invoiceModal').classList.add('show');
    }

    function closeInvoiceModal() {
        document.getElementById('invoiceModal').classList.remove('show');
    }

    // Expose handlers to window object for button onclick access
    window.viewHistoryInvoice = viewHistoryInvoice;
    window.closeInvoiceModal = closeInvoiceModal;

    // Load on page ready
    loadHistory();
}

if (page === 'request-parts') {

    async function loadRequests() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('requestsTable').style.display = 'none';
        document.getElementById('emptyState').style.display = 'none';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/part-requests`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to load part requests.');

            const requests = await response.json();
            document.getElementById('loadingState').style.display = 'none';

            if (requests.length === 0) {
                document.getElementById('emptyState').style.display = 'block';
                return;
            }

            document.getElementById('requestsTable').style.display = 'block';
            const tbody = document.getElementById('requestsBody');
            tbody.innerHTML = '';

            requests.forEach(r => {
                const tr = document.createElement('tr');
                const statusClass = getPartRequestStatusClass(r.status);
                tr.innerHTML = `
                        <td>#${r.id}</td>
                        <td><strong>${r.partName}</strong></td>
                        <td>${r.description || '<span style="color:#888">—</span>'}</td>
                        <td>${new Date(r.requestDate).toLocaleDateString()}</td>
                        <td><span class="status-badge ${statusClass}">${r.status}</span></td>
                    `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    window.openRequestModal = function () {
        document.getElementById('requestForm').reset();
        document.getElementById('requestModal').classList.add('show');
    }

    window.closeModal = function () {
        document.getElementById('requestModal').classList.remove('show');
    }

    window.handleRequestSubmit = async function (e) {
        e.preventDefault();

        const partName = document.getElementById('partName').value.trim();
        const description = document.getElementById('partDescription').value.trim();

        if (!partName) {
            return showAlert('Part name is required.', 'error');
        }

        const submitBtn = document.getElementById('submitBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/part-requests`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ partName, description: description || null })
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || 'Part request submitted successfully.', 'success');
                closeModal();
                loadRequests();
            } else {
                let errorMsg = data.message || 'Failed to submit request.';
                if (data.errors) {
                    const firstError = Object.values(data.errors)[0][0];
                    errorMsg = firstError;
                }
                showAlert(errorMsg, 'error');
            }
        } catch (error) {
            showAlert('Network error. Make sure the backend is running.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Request';
        }
    }

    // Load on page ready
    loadRequests();
}

if (page === 'profile') {
    let profileData = null;

    async function loadProfileData() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('profileWrapper').style.display = 'none';

        try {
            // Fetch profile and history together to populate both columns
            const [profileRes, historyRes] = await Promise.all([
                fetch(`${API_BASE_URL}/customer/profile`, { headers: { 'Authorization': `Bearer ${token}` } }),
                fetch(`${API_BASE_URL}/customer/history`, { headers: { 'Authorization': `Bearer ${token}` } })
            ]);

            if (!profileRes.ok) throw new Error('Failed to load profile.');
            if (!historyRes.ok) throw new Error('Failed to load history.');

            profileData = await profileRes.json();
            const historyData = await historyRes.json();

            document.getElementById('loadingState').style.display = 'none';

            renderProfile();
            renderActivity(historyData);

            document.getElementById('profileWrapper').style.display = 'grid';

        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    function renderProfile() {
        const name = profileData.name || '';
        const email = profileData.email || '';
        const phone = profileData.phoneNumber || '';
        const address = profileData.address || '';

        // Hero card
        document.getElementById('avatarCircle').textContent = getInitials(name);
        document.getElementById('heroName').textContent = name || '—';
        document.getElementById('heroEmail').textContent = email || '—';
        document.getElementById('chipSince').textContent = profileData.registrationDate
            ? new Date(profileData.registrationDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : '—';
        document.getElementById('chipSpent').textContent =
            'Rs. ' + (profileData.totalServiceSpent || 0).toLocaleString();

        const set = (id, val) => {
            const el = document.getElementById(id);
            if (val) {
                el.textContent = val;
                el.className = 'field-value';
            } else {
                el.textContent = 'Not provided';
                el.className = 'field-value muted';
            }
        };

        set('viewName', name);
        set('viewEmail', email);
        set('viewPhone', phone);
        set('viewAddress', address);

        // Store reviews average and recent list
        const avgRating = profileData.averageStoreRating || '—';

        const avgRatingEl = document.getElementById('averageStoreRating');
        if (avgRatingEl) {
            if (avgRating && avgRating.includes('⭐')) {
                const numPart = avgRating.replace('⭐', '').trim();
                avgRatingEl.innerHTML = `<span class="star-icon gold" style="width: 22px; height: 22px; margin-right: 8px; vertical-align: middle;"></span><span style="vertical-align: middle;">${numPart}</span>`;
            } else {
                avgRatingEl.textContent = avgRating;
            }
        }

        const topRatingEl = document.getElementById('companyStoreRatingTop');
        if (topRatingEl) {
            if (avgRating && avgRating.includes('⭐')) {
                const numPart = avgRating.replace('⭐', '').trim();
                topRatingEl.innerHTML = `<span class="star-icon gold" style="width: 22px; height: 22px; margin-right: 6px;"></span><span style="font-size: 20px; font-weight: 700; color: #fff; vertical-align: middle;">${numPart}</span>`;
            } else {
                topRatingEl.innerHTML = `<span style="color: #64748b; font-size: 14px; font-weight: 500;">No ratings yet</span>`;
            }
        }

        const reviewListEl = document.getElementById('recentStoreReviewsList');
        if (profileData.recentStoreReviews && profileData.recentStoreReviews.length > 0) {
            reviewListEl.innerHTML = '';
            profileData.recentStoreReviews.forEach(r => {
                // Count number of emoji stars in ratingStars
                const starCount = (r.ratingStars.match(/⭐/g) || []).length;
                let starsHtml = '';
                for (let i = 1; i <= 5; i++) {
                    if (i <= starCount) {
                        starsHtml += `<span class="star-icon gold" style="margin-right: 2px;"></span>`;
                    } else {
                        starsHtml += `<span class="star-icon" style="margin-right: 2px;"></span>`;
                    }
                }

                const item = document.createElement('div');
                item.className = 'recent-item';
                item.innerHTML = `
                        <div class="recent-item-info">
                            <div class="recent-item-title">${r.reviewerName}</div>
                            <div class="recent-item-date">${new Date(r.reviewDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                        </div>
                        <div style="display: flex; align-items: center; font-size: 16px;">${starsHtml}</div>
                    `;
                reviewListEl.appendChild(item);
            });
        } else {
            reviewListEl.innerHTML = '<div class="recent-empty">No reviews submitted yet.</div>';
        }
    }

    function renderActivity(history) {
        const vehiclesCount = history.vehicles ? history.vehicles.length : 0;
        const appointmentsCount = history.appointments ? history.appointments.length : 0;
        const requestsCount = history.partRequests ? history.partRequests.length : 0;
        const purchasesCount = history.purchases ? history.purchases.length : 0;

        document.getElementById('statVehicles').textContent = vehiclesCount;
        document.getElementById('statAppointments').textContent = appointmentsCount;
        document.getElementById('statRequests').textContent = requestsCount;
        document.getElementById('statPurchases').textContent = purchasesCount;

        // Vehicle lookup map for appointment list
        const vehicleMap = {};
        if (history.vehicles) {
            history.vehicles.forEach(v => {
                vehicleMap[v.id] = v.model;
            });
        }

        // Render recent appointments (up to 3)
        const listEl = document.getElementById('recentAppointmentsList');
        if (appointmentsCount > 0) {
            listEl.innerHTML = '';
            const recent = history.appointments.slice().reverse().slice(0, 3);

            recent.forEach(a => {
                const vehicleName = vehicleMap[a.vehicleId] || `Vehicle #${a.vehicleId}`;
                const d = new Date(a.appointmentDate);
                const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

                const item = document.createElement('div');
                item.className = 'recent-item';
                item.innerHTML = `
                        <div class="recent-item-info">
                            <div class="recent-item-title">${vehicleName} Service</div>
                            <div class="recent-item-date">${dateStr}</div>
                        </div>
                        <div class="recent-item-status status-badge ${getStatusClass(a.status)}">${a.status}</div>
                    `;
                listEl.appendChild(item);
            });
        } else {
            listEl.innerHTML = '<div class="recent-empty">No recent appointments.</div>';
        }
    }

    function toggleEditMode() {
        if (!profileData) return;

        document.getElementById('editName').value = profileData.name || '';
        document.getElementById('editEmailDisplay').textContent = profileData.email || '—';
        document.getElementById('editPhone').value = profileData.phoneNumber || '';
        document.getElementById('editAddress').value = profileData.address || '';

        document.getElementById('profileView').style.display = 'none';
        document.getElementById('profileEdit').style.display = 'block';
    }
    window.toggleEditMode = toggleEditMode;

    function cancelEdit() {
        document.getElementById('profileEdit').style.display = 'none';
        document.getElementById('profileView').style.display = 'block';
    }
    window.cancelEdit = cancelEdit;

    async function handleProfileSubmit(e) {
        e.preventDefault();

        const name = document.getElementById('editName').value.trim();
        if (!name) {
            return showAlert('Name is required.', 'error');
        }

        const body = {
            name,
            phoneNumber: document.getElementById('editPhone').value.trim() || null,
            address: document.getElementById('editAddress').value.trim() || null
        };

        const saveBtn = document.getElementById('saveBtn');
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';

        try {
            const response = await fetch(`${API_BASE_URL}/customer/profile`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || 'Profile updated successfully.', 'success');
                cancelEdit();
                loadProfileData(); // refresh all display data
            } else {
                let errorMsg = data.message || 'Failed to update profile.';
                if (data.errors) {
                    const firstError = Object.values(data.errors)[0][0];
                    errorMsg = firstError;
                }
                showAlert(errorMsg, 'error');
            }
        } catch (error) {
            showAlert('Network error. Make sure the backend is running.', 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
        }
    }
    window.handleProfileSubmit = handleProfileSubmit;

    function setStarRating(rating) {
        document.getElementById('storeReviewRating').value = rating;
        const stars = document.querySelectorAll('#starRatingPicker .star-picker');
        stars.forEach((star, idx) => {
            if (idx < rating) {
                star.classList.add('selected');
            } else {
                star.classList.remove('selected');
            }
        });
    }
    window.setStarRating = setStarRating;

    async function handleStoreReviewSubmit(e) {
        e.preventDefault();
        const ratingVal = document.getElementById('storeReviewRating').value;
        if (!ratingVal) {
            return showAlert('Please select a star rating first.', 'error');
        }

        const submitBtn = document.getElementById('submitReviewBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        try {
            const response = await fetch(`${API_BASE_URL}/storereview`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ rating: parseInt(ratingVal) })
            });

            const data = await response.json();

            if (response.ok) {
                showAlert(data.message || 'Store review submitted successfully.', 'success');
                // Reset star selection
                document.getElementById('storeReviewRating').value = '';
                const stars = document.querySelectorAll('#starRatingPicker .star-picker');
                stars.forEach(s => s.classList.remove('selected'));

                // Reload profile data to refresh average and list
                await loadProfileData();
            } else {
                showAlert(data.message || 'Failed to submit review.', 'error');
            }
        } catch (error) {
            showAlert('Network error. Make sure the backend is running.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Rating';
        }
    }
    window.handleStoreReviewSubmit = handleStoreReviewSubmit;

    // Load on page ready
    loadProfileData();
}

// ==========================================
// PAGE: AVAILABLE PARTS
// ==========================================
if (page === 'available-parts') {
    let allAvailableParts = [];

    async function loadAvailableParts() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('partsTableContainer').style.display = 'none';
        document.getElementById('emptyState').style.display = 'none';

        try {
            const response = await fetch(`${API_BASE_URL}/parts/available`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to load parts.');

            allAvailableParts = await response.json();
            document.getElementById('loadingState').style.display = 'none';
            window.renderAvailablePartsTable();
        } catch (error) {
            document.getElementById('loadingState').style.display = 'none';
            showAlert(error.message || 'Network error.', 'error');
        }
    }

    window.renderAvailablePartsTable = function () {
        const query = document.getElementById('searchInput').value.toLowerCase().trim();

        const filteredParts = allAvailableParts.filter(p =>
            p.name.toLowerCase().includes(query) ||
            p.category.toLowerCase().includes(query) ||
            (p.description && p.description.toLowerCase().includes(query))
        );

        if (filteredParts.length === 0) {
            document.getElementById('partsTableContainer').style.display = 'none';
            document.getElementById('emptyState').style.display = 'block';
            return;
        }

        document.getElementById('emptyState').style.display = 'none';
        document.getElementById('partsTableContainer').style.display = 'block';

        const tbody = document.getElementById('partsBody');
        tbody.innerHTML = '';

        filteredParts.forEach(p => {
            const tr = document.createElement('tr');

            // For customers, we only care if it's in stock or not, but the endpoint only returns in-stock anyway.
            // Still, we show the quantity nicely or just "In Stock".
            const stockStatus = p.stockQuantity > 0
                ? `<span class="status-badge" style="background:#064e3b;color:#34d399;">In Stock</span>`
                : `<span class="status-badge status-cancelled">Out of Stock</span>`;

            tr.innerHTML = `
                <td><strong>${p.name}</strong></td>
                <td><span class="status-badge status-inprogress">${p.category}</span></td>
                <td>${p.description || '<span style="color:#888">—</span>'}</td>
                <td><strong>Rs. ${p.price.toFixed(2)}</strong></td>
                <td>${stockStatus}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // Load on page ready
    loadAvailableParts();
}
