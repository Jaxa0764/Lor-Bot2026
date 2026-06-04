// --- LOR Medical Center Admin Dashboard Controller ---

let adminToken = localStorage.getItem('admin_token') || '';
let analyticsChartInstance = null;
let currentAdminTab = 'appointments';

document.addEventListener('DOMContentLoaded', () => {
    // 1. Check if token already exists and verify
    if (adminToken) {
        verifyAdminSession();
    }

    // 2. Setup administrative listeners
    setupAdminListeners();
});

// --- SESSION VERIFICATION ---
async function verifyAdminSession() {
    try {
        const response = await fetch('/api/auth/verify', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            console.log("Active Admin session verified.");
            // Hide login triggers, show dashboard
            showAdminDashboard();
        } else {
            console.warn("Expired admin token, purging session.");
            purgeAdminSession();
        }
    } catch (e) {
        console.error("Auth server offline:", e);
    }
}

function purgeAdminSession() {
    adminToken = '';
    localStorage.removeItem('admin_token');
    document.getElementById('admin-overlay').style.display = 'none';
}

function showAdminDashboard() {
    document.getElementById('admin-overlay').style.display = 'block';
    // Load dashboard metrics and tab data
    fetchAdminStats();
    loadAdminTabContent();
}

function setupAdminListeners() {
    // Trigger login modal
    document.getElementById('admin-login-trigger').addEventListener('click', () => {
        if (adminToken) {
            showAdminDashboard();
        } else {
            document.getElementById('admin-login-modal').style.display = 'flex';
        }
    });

    // Close login modal
    document.getElementById('close-admin-login').addEventListener('click', () => {
        document.getElementById('admin-login-modal').style.display = 'none';
    });

    // Handle Login Form
    document.getElementById('admin-login-form').addEventListener('submit', handleAdminLogin);

    // Logout & Exit Buttons
    document.getElementById('admin-logout-btn').addEventListener('click', () => {
        if (confirm("Are you sure you want to log out of the admin panel?")) {
            purgeAdminSession();
        }
    });

    document.getElementById('admin-exit-btn').addEventListener('click', () => {
        // Just hide the overlay, retains credentials
        document.getElementById('admin-overlay').style.display = 'none';
    });

    // Admin tab page switches
    const tabBtns = document.querySelectorAll('.admin-tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            tabBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            // Switch tabs
            const tabId = e.target.getAttribute('data-admin-tab');
            currentAdminTab = tabId;
            
            const panels = document.querySelectorAll('.admin-tab-panel');
            panels.forEach(p => p.classList.remove('active'));
            document.getElementById(`admin-panel-${tabId}`).classList.add('active');
            
            loadAdminTabContent();
        });
    });

    // Settings Form Submit
    document.getElementById('admin-settings-form').addEventListener('submit', handleSettingsSubmit);

    // Doctors CRUD Modal Close
    document.getElementById('close-admin-doctor-modal').addEventListener('click', () => {
        document.getElementById('admin-doctor-modal').style.display = 'none';
    });
    document.getElementById('admin-doctor-form').addEventListener('submit', handleDoctorSubmit);
    document.getElementById('admin-add-doctor-btn').addEventListener('click', () => {
        document.getElementById('admin-doctor-form').reset();
        document.getElementById('admin-doc-id').value = '';
        document.getElementById('admin-doctor-modal-title').innerText = "Add Doctor Profile";
        document.getElementById('admin-doctor-modal').style.display = 'flex';
    });

    // Services CRUD Modal Close
    document.getElementById('close-admin-service-modal').addEventListener('click', () => {
        document.getElementById('admin-service-modal').style.display = 'none';
    });
    document.getElementById('admin-service-form').addEventListener('submit', handleServiceSubmit);
    document.getElementById('admin-add-service-btn').addEventListener('click', () => {
        document.getElementById('admin-service-form').reset();
        document.getElementById('admin-srv-id').value = '';
        document.getElementById('admin-service-modal-title').innerText = "Add Medical Service";
        document.getElementById('admin-service-modal').style.display = 'flex';
    });

    // NLP Trigger CRUD Modal Close
    document.getElementById('close-admin-faq-modal').addEventListener('click', () => {
        document.getElementById('admin-faq-modal').style.display = 'none';
    });
    document.getElementById('admin-faq-form').addEventListener('submit', handleFAQSubmit);
    document.getElementById('admin-add-faq-btn').addEventListener('click', () => {
        document.getElementById('admin-faq-form').reset();
        document.getElementById('admin-faq-id').value = '';
        document.getElementById('admin-faq-modal-title').innerText = "Add AI NLP FAQ Trigger";
        document.getElementById('admin-faq-modal').style.display = 'flex';
    });
}

// --- ADMIN LOGIN ---
async function handleAdminLogin(e) {
    e.preventDefault();
    
    const userVal = document.getElementById('admin-username').value.trim();
    const passVal = document.getElementById('admin-password').value;

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: userVal, password: passVal })
        });

        if (response.ok) {
            const data = await response.json();
            adminToken = data.access_token;
            localStorage.setItem('admin_token', adminToken);
            
            // Close login dialog, open overlay
            document.getElementById('admin-login-modal').style.display = 'none';
            showAdminDashboard();
            e.target.reset();
        } else {
            alert("Unauthorized admin access. Credentials incorrect.");
        }
    } catch(err) {
        alert("Login backend API unavailable.");
    }
}

// --- STATS & CHARTS CONTROLLER ---
async function fetchAdminStats() {
    try {
        const response = await fetch('/api/analytics', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            const stats = await response.json();
            updateStatsUI(stats);
            renderAnalyticsChart(stats.daily_stats);
        }
    } catch (e) {
        console.error("Failed to load dashboard statistics:", e);
    }
}

function updateStatsUI(stats) {
    document.getElementById('stat-total-bookings').innerText = stats.total_appointments;
    document.getElementById('stat-pending-bookings').innerText = stats.pending_appointments;
    document.getElementById('stat-revenue').innerText = `$${stats.revenue.toFixed(0)}`;
    document.getElementById('stat-total-doctors').innerText = stats.total_doctors;
}

function renderAnalyticsChart(dailyStats) {
    const ctx = document.getElementById('analyticsChart').getContext('2d');
    
    const labels = dailyStats.map(d => d.date);
    const counts = dailyStats.map(d => d.count);

    if (analyticsChartInstance) {
        analyticsChartInstance.destroy();
    }

    analyticsChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Reservations Count',
                data: counts,
                borderColor: '#2563eb',
                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#0ea5e9',
                pointRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 }
                }
            }
        }
    });
}

// --- TAB DATA ROUTING ---
function loadAdminTabContent() {
    switch (currentAdminTab) {
        case 'appointments':
            fetchAdminAppointments();
            break;
        case 'doctors':
            fetchAdminDoctors();
            break;
        case 'services':
            fetchAdminServices();
            break;
        case 'chatbot':
            fetchAdminFAQs();
            break;
        case 'settings':
            loadSettingsForm();
            break;
    }
}

// --- TAB 1: APPOINTMENTS QUEUE CONTROLLER ---
async function fetchAdminAppointments() {
    const tableBody = document.querySelector('#admin-appointments-table tbody');
    tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px;">Fetching bookings queue...</td></tr>';

    try {
        const response = await fetch('/api/appointments', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderAppointmentsTable(data);
        }
    } catch(e) {}
}

function renderAppointmentsTable(appointments) {
    const tableBody = document.querySelector('#admin-appointments-table tbody');
    tableBody.innerHTML = '';

    if (appointments.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--text-light);">No appointments found in the queue.</td></tr>';
        return;
    }

    appointments.forEach(app => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        
        let statusStyle = 'color: var(--warning); background: rgba(245, 158, 11, 0.15);';
        if (app.status === 'completed') {
            statusStyle = 'color: var(--accent); background: var(--accent-glow);';
        } else if (app.status === 'cancelled') {
            statusStyle = 'color: var(--danger); background: rgba(239, 68, 68, 0.15);';
        }

        tr.innerHTML = `
            <td style="padding:12px; font-weight:600; color:var(--primary);">${app.booking_id}</td>
            <td style="padding:12px;">
                <strong>${app.patient_name}</strong><br>
                <span style="font-size:0.75rem; color:var(--text-secondary);">${app.patient_phone}</span>
            </td>
            <td style="padding:12px;">${app.doctor ? app.doctor.name : 'Unknown'}</td>
            <td style="padding:12px;">
                ${app.date}<br>
                <span style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">🕒 ${app.time_slot}</span>
            </td>
            <td style="padding:12px;">
                <span style="display:inline-block; padding:2px 8px; border-radius:10px; font-size:0.75rem; font-weight:600; ${statusStyle}">
                    ${app.status.toUpperCase()}
                </span>
            </td>
            <td style="padding:12px; text-align:center; display:flex; gap:6px; justify-content:center; align-items:center; height:60px;">
                ${app.status === 'pending' ? `
                    <button class="book-now-btn" style="background:var(--accent); font-size:0.75rem; padding:4px 8px;" onclick="changeBookingStatus('${app.booking_id}', 'completed')">
                        Complete
                    </button>
                    <button class="book-now-btn" style="background:var(--danger); font-size:0.75rem; padding:4px 8px;" onclick="changeBookingStatus('${app.booking_id}', 'cancelled')">
                        Cancel
                    </button>
                ` : `
                    <span style="color:var(--text-light); font-size:0.75rem;">Done</span>
                `}
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

window.changeBookingStatus = async function(bookingId, status) {
    if (!confirm(`Mark appointment ${bookingId} as ${status}?`)) return;

    try {
        const response = await fetch(`/api/appointments/${bookingId}/status`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}` 
            },
            body: JSON.stringify({ value: status })
        });

        if (response.ok) {
            // Reload stats and current queue
            fetchAdminStats();
            fetchAdminAppointments();
        }
    } catch (e) {
        alert("Failed to modify appointment status.");
    }
};

// --- TAB 2: DOCTORS CRUD CONTROLLER ---
async function fetchAdminDoctors() {
    const list = document.getElementById('admin-doctors-list');
    list.innerHTML = '<p style="text-align:center; padding:15px;">Loading specialist rosters...</p>';

    try {
        const response = await fetch('/api/doctors/all', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            const doctors = await response.json();
            renderAdminDoctorsList(doctors);
        }
    } catch(e) {}
}

function renderAdminDoctorsList(doctors) {
    const list = document.getElementById('admin-doctors-list');
    list.innerHTML = '';

    if (doctors.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:var(--text-light);">No doctors profiles inside records.</p>';
        return;
    }

    doctors.forEach(doc => {
        const item = document.createElement('div');
        item.className = 'price-card';
        item.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <strong>${doc.name}</strong> - <span style="color:var(--primary); font-size:0.8rem;">${doc.specialty}</span>
                    <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">🕒 Shift: ${doc.arrival_time} - ${doc.leaving_time} | Lunch: ${doc.lunch_break}</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button class="book-now-btn" style="background:var(--primary); font-size:0.75rem; padding:4px 8px;" onclick='editDoctorModal(${JSON.stringify(doc)})'>
                        Edit
                    </button>
                    <button class="book-now-btn" style="background:var(--danger); font-size:0.75rem; padding:4px 8px;" onclick="deleteDoctor(${doc.id})">
                        Delete
                    </button>
                </div>
            </div>
        `;
        list.appendChild(item);
    });
}

window.editDoctorModal = function(doc) {
    document.getElementById('admin-doc-id').value = doc.id;
    document.getElementById('admin-doc-name').value = doc.name;
    document.getElementById('admin-doc-specialty').value = doc.specialty;
    document.getElementById('admin-doc-info').value = doc.info || '';
    document.getElementById('admin-doc-arrival').value = doc.arrival_time;
    document.getElementById('admin-doc-leaving').value = doc.leaving_time;
    document.getElementById('admin-doc-lunch').value = doc.lunch_break;
    document.getElementById('admin-doc-photo').value = doc.photo_url || '';
    document.getElementById('admin-doc-tg').value = doc.telegram_link || '';
    document.getElementById('admin-doc-phone').value = doc.phone || '';

    document.getElementById('admin-doctor-modal-title').innerText = "Modify Doctor Profile";
    document.getElementById('admin-doctor-modal').style.display = 'flex';
};

async function handleDoctorSubmit(e) {
    e.preventDefault();

    const docId = document.getElementById('admin-doc-id').value;
    const payload = {
        name: document.getElementById('admin-doc-name').value.trim(),
        specialty: document.getElementById('admin-doc-specialty').value.trim(),
        info: document.getElementById('admin-doc-info').value.trim(),
        arrival_time: document.getElementById('admin-doc-arrival').value.trim(),
        leaving_time: document.getElementById('admin-doc-leaving').value.trim(),
        lunch_break: document.getElementById('admin-doc-lunch').value.trim(),
        photo_url: document.getElementById('admin-doc-photo').value.trim() || null,
        telegram_link: document.getElementById('admin-doc-tg').value.trim() || null,
        phone: document.getElementById('admin-doc-phone').value.trim() || null,
        is_active: true
    };

    const method = docId ? 'PUT' : 'POST';
    const endpoint = docId ? `/api/doctors/${docId}` : '/api/doctors';

    try {
        const response = await fetch(endpoint, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            document.getElementById('admin-doctor-modal').style.display = 'none';
            fetchAdminDoctors();
            // Also update customer view side dynamically
            if (typeof fetchDoctors === 'function') fetchDoctors();
        }
    } catch(err) {
        alert("Failed to save doctor profile.");
    }
}

window.deleteDoctor = async function(id) {
    if (!confirm("Are you sure you want to completely delete this doctor profile? All associated appointments will be lost.")) return;

    try {
        const response = await fetch(`/api/doctors/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (response.ok) {
            fetchAdminDoctors();
            if (typeof fetchDoctors === 'function') fetchDoctors();
        }
    } catch(e) {}
};

// --- TAB 3: SERVICES CRUD CONTROLLER ---
async function fetchAdminServices() {
    const tableBody = document.querySelector('#admin-services-table tbody');
    tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:15px;">Loading pricelist...</td></tr>';

    try {
        const response = await fetch('/api/services/all', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderAdminServicesTable(data);
        }
    } catch(e) {}
}

function renderAdminServicesTable(services) {
    const tableBody = document.querySelector('#admin-services-table tbody');
    tableBody.innerHTML = '';

    if (services.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:var(--text-light);">No services in pricelist.</td></tr>';
        return;
    }

    services.forEach(srv => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        tr.innerHTML = `
            <td style="padding:12px;"><strong>${srv.name}</strong></td>
            <td style="padding:12px;"><span style="font-size:0.75rem; color:var(--primary); font-weight:600;">${srv.category}</span></td>
            <td style="padding:12px; font-weight:700; color:var(--accent);">$${srv.price.toFixed(2)}</td>
            <td style="padding:12px; text-align:center; display:flex; gap:6px; justify-content:center;">
                <button class="book-now-btn" style="background:var(--primary); font-size:0.75rem; padding:4px 8px;" onclick='editServiceModal(${JSON.stringify(srv)})'>
                    Edit
                </button>
                <button class="book-now-btn" style="background:var(--danger); font-size:0.75rem; padding:4px 8px;" onclick="deleteService(${srv.id})">
                    Delete
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

window.editServiceModal = function(srv) {
    document.getElementById('admin-srv-id').value = srv.id;
    document.getElementById('admin-srv-name').value = srv.name;
    document.getElementById('admin-srv-category').value = srv.category;
    document.getElementById('admin-srv-price').value = srv.price;
    document.getElementById('admin-srv-desc').value = srv.description || '';

    document.getElementById('admin-service-modal-title').innerText = "Modify Medical Service";
    document.getElementById('admin-service-modal').style.display = 'flex';
};

async function handleServiceSubmit(e) {
    e.preventDefault();

    const srvId = document.getElementById('admin-srv-id').value;
    const payload = {
        name: document.getElementById('admin-srv-name').value.trim(),
        category: document.getElementById('admin-srv-category').value,
        price: parseFloat(document.getElementById('admin-srv-price').value),
        description: document.getElementById('admin-srv-desc').value.trim() || null,
        is_active: true
    };

    const method = srvId ? 'PUT' : 'POST';
    const endpoint = srvId ? `/api/services/${srvId}` : '/api/services';

    try {
        const response = await fetch(endpoint, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            document.getElementById('admin-service-modal').style.display = 'none';
            fetchAdminServices();
            if (typeof fetchServices === 'function') fetchServices();
        }
    } catch(err) {
        alert("Failed to save service price.");
    }
}

window.deleteService = async function(id) {
    if (!confirm("Are you sure you want to delete this service price?")) return;

    try {
        const response = await fetch(`/api/services/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (response.ok) {
            fetchAdminServices();
            if (typeof fetchServices === 'function') fetchServices();
        }
    } catch(e) {}
};

// --- TAB 4: CHATBOT FAQs CRUD CONTROLLER ---
async function fetchAdminFAQs() {
    const list = document.getElementById('admin-chatbot-list');
    list.innerHTML = '<p style="text-align:center; padding:15px;">Loading AI rules...</p>';

    try {
        const response = await fetch('/api/ai/faqs', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            renderAdminFAQsList(data);
        }
    } catch(e) {}
}

function renderAdminFAQsList(faqs) {
    const list = document.getElementById('admin-chatbot-list');
    list.innerHTML = '';

    if (faqs.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:var(--text-light);">No AI NLP rules found.</p>';
        return;
    }

    faqs.forEach(faq => {
        const item = document.createElement('div');
        item.className = 'price-card';
        item.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div style="flex-grow:1; padding-right:12px;">
                    <strong>Q: ${faq.question}</strong>
                    <p style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px;">A: ${faq.answer}</p>
                    <div style="font-size:0.7rem; color:var(--primary); font-weight:600; margin-top:6px;">
                        🔑 Keywords: ${faq.keywords || 'None'} | 📈 Match Count: ${faq.click_count}
                    </div>
                </div>
                <button class="book-now-btn" style="background:var(--danger); font-size:0.75rem; padding:4px 8px; flex-shrink:0;" onclick="deleteFAQ(${faq.id})">
                    Delete
                </button>
            </div>
        `;
        list.appendChild(item);
    });
}

async function handleFAQSubmit(e) {
    e.preventDefault();

    const payload = {
        question: document.getElementById('admin-faq-question').value.trim(),
        answer: document.getElementById('admin-faq-answer').value.trim(),
        keywords: document.getElementById('admin-faq-keywords').value.trim() || null
    };

    try {
        const response = await fetch('/api/ai/faqs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            document.getElementById('admin-faq-modal').style.display = 'none';
            fetchAdminFAQs();
        }
    } catch(err) {
        alert("Failed to save AI trigger rule.");
    }
}

window.deleteFAQ = async function(id) {
    if (!confirm("Delete this AI trigger rule?")) return;

    try {
        const response = await fetch(`/api/ai/faqs/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (response.ok) {
            fetchAdminFAQs();
        }
    } catch(e) {}
};

// --- TAB 5: CLINIC SETTINGS CONTROLLER ---
async function loadSettingsForm() {
    try {
        const response = await fetch('/api/settings');
        if (response.ok) {
            const data = await response.json();
            
            document.getElementById('admin-input-phone').value = data.phone || '';
            document.getElementById('admin-input-telegram').value = data.telegram_support || '';
            document.getElementById('admin-input-email').value = data.email || '';
            document.getElementById('admin-input-address').value = data.address || '';
            document.getElementById('admin-input-hours').value = data.working_hours || '';
            document.getElementById('admin-input-coordinates').value = data.coordinates || '';
        }
    } catch(e) {}
}

async function handleSettingsSubmit(e) {
    e.preventDefault();

    const keys = {
        phone: document.getElementById('admin-input-phone').value.trim(),
        telegram_support: document.getElementById('admin-input-telegram').value.trim(),
        email: document.getElementById('admin-input-email').value.trim(),
        address: document.getElementById('admin-input-address').value.trim(),
        working_hours: document.getElementById('admin-input-hours').value.trim(),
        coordinates: document.getElementById('admin-input-coordinates').value.trim()
    };

    try {
        let success = true;
        for (const [key, val] of Object.entries(keys)) {
            const response = await fetch(`/api/settings/${key}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${adminToken}`
                },
                body: JSON.stringify({ value: val })
            });
            if (!response.ok) success = false;
        }

        if (success) {
            alert("Clinic system parameters updated successfully!");
            // Reload global settings
            if (typeof fetchClinicSettings === 'function') fetchClinicSettings();
        } else {
            alert("Error: Some settings failed to update.");
        }
    } catch(e) {
        alert("Failed to connect to settings API.");
    }
}
