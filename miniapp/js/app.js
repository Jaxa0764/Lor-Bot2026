// --- LOR Medical Center Client SPA Controller ---

// Global Variables
let currentTab = 'home';
let clinicMap = null;
let mapMarker = null;
let activeDoctorList = [];
let activeServiceList = [];
let clinicSettings = {};
let selectedSlot = null;
let html5QrcodeScanner = null;

// Initialize Telegram WebApp integration
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

document.addEventListener('DOMContentLoaded', () => {
    // 1. Telegram App configurations
    if (tg) {
        tg.ready();
        tg.expand();
        // Support Telegram color styles
        if (tg.colorScheme) {
            setTheme(tg.colorScheme);
        }
    } else {
        // Fallback local localStorage theme support
        const savedTheme = localStorage.getItem('theme') || 'dark';
        setTheme(savedTheme);
    }

    // 2. Hide Loading Screen with smooth fade
    setTimeout(() => {
        const loader = document.getElementById('loading-overlay');
        loader.style.opacity = 0;
        setTimeout(() => {
            loader.style.display = 'none';
        }, 500);
    }, 1800);

    // 3. Register Event Listeners
    setupEventListeners();

    // 4. Fetch initial core clinic data
    fetchClinicSettings();
    fetchDoctors();
    fetchServices();
});

// --- THEME SWAPPER CONTROLLER ---
function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const themeBtn = document.getElementById('theme-toggle');
    if (theme === 'dark') {
        themeBtn.innerHTML = '☀️';
        localStorage.setItem('theme', 'dark');
    } else {
        themeBtn.innerHTML = '🌙';
        localStorage.setItem('theme', 'light');
    }
    // Update map style if initialized
    if (clinicMap) {
        updateMapTiles(theme);
    }
}

function setupEventListeners() {
    // Theme toggle button
    document.getElementById('theme-toggle').addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        setTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });

    // Form Submissions
    document.getElementById('contact-feedback-form').addEventListener('submit', (e) => {
        e.preventDefault();
        alert('Thank you for contacting LOR Medical Center! Our reception will call you back shortly.');
        e.target.reset();
    });

    document.getElementById('appointment-booking-form').addEventListener('submit', handleBookingSubmit);

    // Booking Dialog Controls
    document.getElementById('close-booking-modal').addEventListener('click', () => {
        document.getElementById('booking-modal').style.display = 'none';
    });
    
    document.getElementById('close-receipt-modal').addEventListener('click', () => {
        document.getElementById('receipt-modal').style.display = 'none';
    });

    // Date change triggers slot re-calculation
    document.getElementById('booking-date').addEventListener('change', (e) => {
        const docId = document.getElementById('booking-doctor-id').value;
        fetchAvailableSlots(docId, e.target.value);
    });

    // Price list search & category tabs
    document.getElementById('services-search').addEventListener('input', handleServiceSearch);
    
    const tabs = document.querySelectorAll('#services-category-tabs .category-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            tabs.forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            filterServices();
        });
    });

    // AI Chatbot controls
    document.getElementById('ai-chat-trigger').addEventListener('click', () => {
        const win = document.getElementById('ai-chat-window');
        win.style.display = win.style.display === 'flex' ? 'none' : 'flex';
    });
    
    document.getElementById('close-ai-chat').addEventListener('click', () => {
        document.getElementById('ai-chat-window').style.display = 'none';
    });

    document.getElementById('chat-send-btn').addEventListener('click', sendChatMessage);
    document.getElementById('chat-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });

    // QR scanner trigger controls
    document.getElementById('scanner-btn').addEventListener('click', startQRScanner);
    document.getElementById('close-scanner').addEventListener('click', stopQRScanner);

    // Receipts visual toggle
    document.getElementById('my-receipts-btn').addEventListener('click', toggleMyBookingsList);
}

// --- ROUTER VIEW NAVIGATION ---
function navigateTo(tabId) {
    currentTab = tabId;
    
    // Switch Navigation highlight
    const navItems = document.querySelectorAll('.bottom-nav .nav-item');
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('onclick').includes(tabId)) {
            item.classList.add('active');
        }
    });

    // Switch active viewport pages
    const pages = document.querySelectorAll('.page-view');
    pages.forEach(page => {
        page.classList.remove('active');
        if (page.id === `page-${tabId}`) {
            page.classList.add('active');
        }
    });

    // Special Trigger actions on page active
    if (tabId === 'location') {
        setTimeout(initializeClinicMap, 200);
    }
}

// --- INITIALIZE INTERACTIVE LEAFLET MAP ---
function initializeClinicMap() {
    if (clinicMap) {
        clinicMap.invalidateSize();
        return;
    }

    // Default Tashkent coords
    let lat = 41.2825;
    let lon = 69.2133;

    if (clinicSettings.coordinates) {
        try {
            const parts = clinicSettings.coordinates.split(',');
            lat = parseFloat(parts[0]);
            lon = parseFloat(parts[1]);
        } catch (e) {
            console.error("Invalid coordinates in settings:", e);
        }
    }

    // Spawn Leaflet Map
    clinicMap = L.map('map-container').setView([lat, lon], 14);
    
    // Render starting tiles
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    updateMapTiles(currentTheme);

    // Add marker with styled glassmorphic clinic name popup
    mapMarker = L.marker([lat, lon]).addTo(clinicMap)
        .bindPopup(`<strong>LOR Medical Center</strong><br>12 Chilanzar Street`)
        .openPopup();
}

// Switches map tiles to match light/dark styles beautifully
function updateMapTiles(theme) {
    if (!clinicMap) return;

    // Clear old map layers
    clinicMap.eachLayer((layer) => {
        if (layer instanceof L.TileLayer) {
            clinicMap.removeLayer(layer);
        }
    });

    let tileUrl = '';
    let attribution = '&copy; OpenStreetMap contributors';

    if (theme === 'dark') {
        // High-contrast clean dark voyager tiles
        tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
        attribution += ' &copy; CartoDB';
    } else {
        // Gentle voyager light tiles
        tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
        attribution += ' &copy; CartoDB';
    }

    L.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: attribution
    }).addTo(clinicMap);
}

// --- API DATA INGESTION & REST CALLS ---

async function fetchClinicSettings() {
    try {
        const response = await fetch('/api/settings');
        if (response.ok) {
            clinicSettings = await response.json();
            updateDOMClinicSettings();
        }
    } catch (e) {
        console.error("Failed to fetch clinic parameters:", e);
    }
}

function updateDOMClinicSettings() {
    if (clinicSettings.phone) {
        document.getElementById('settings-phone').innerHTML = clinicSettings.phone;
        document.getElementById('settings-phone').href = `tel:${clinicSettings.phone}`;
    }
    if (clinicSettings.telegram_support) {
        document.getElementById('settings-telegram').innerHTML = clinicSettings.telegram_support;
        document.getElementById('settings-telegram').href = `https://t.me/${clinicSettings.telegram_support.replace('@', '')}`;
    }
    if (clinicSettings.email) {
        document.getElementById('settings-email').innerHTML = clinicSettings.email;
    }
    if (clinicSettings.address) {
        document.getElementById('settings-address').innerHTML = clinicSettings.address;
    }
    if (clinicSettings.working_hours) {
        document.getElementById('settings-working-hours').innerHTML = clinicSettings.working_hours;
    }
}

async function fetchDoctors() {
    try {
        const response = await fetch('/api/doctors');
        if (response.ok) {
            activeDoctorList = await response.json();
            renderDoctors();
        }
    } catch (e) {
        console.error("Failed to fetch ENT specialist profiles:", e);
        document.getElementById('doctors-list-container').innerHTML = 
            `<p style="color:var(--danger); text-align:center; padding:20px;">Error loading doctors roster. Please check server.</p>`;
    }
}

function renderDoctors() {
    const container = document.getElementById('doctors-list-container');
    container.innerHTML = '';

    if (activeDoctorList.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:var(--text-light);">No doctors currently registered on duty.</p>';
        return;
    }

    activeDoctorList.forEach(doc => {
        const card = document.createElement('div');
        card.className = 'doctor-row-card';
        card.innerHTML = `
            <div class="doctor-photo-wrap">
                <img class="doctor-photo" src="${doc.photo_url || '/static/img/doc-placeholder.png'}" alt="${doc.name}" onerror="this.src='https://cdn-icons-png.flaticon.com/512/387/387561.png'">
                <span class="doctor-badge-status">Duty</span>
            </div>
            <div class="doctor-detail-info">
                <h3 class="doc-name">${doc.name}</h3>
                <div class="doc-specialty">${doc.specialty}</div>
                <p style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:8px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">
                    ${doc.info || ''}
                </p>
                <div class="doc-meta-item">
                    🕒 Hours: ${doc.arrival_time} - ${doc.leaving_time} (Lunch: ${doc.lunch_break})
                </div>
                <div class="doc-actions">
                    <div class="doc-links">
                        <a class="icon-circle-btn" href="${doc.telegram_link || '#'}" target="_blank" title="Telegram Profile">
                            💬
                        </a>
                        <a class="icon-circle-btn" href="tel:${doc.phone || '#'}" title="Call Staff">
                            📞
                        </a>
                    </div>
                    <button class="book-now-btn" onclick="openBookingModal(${doc.id}, '${doc.name.replace(/'/g, "\\'")}')">
                        Book Slot
                    </button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

async function fetchServices() {
    try {
        const response = await fetch('/api/services');
        if (response.ok) {
            activeServiceList = await response.json();
            renderServices(activeServiceList);
        }
    } catch (e) {
        console.error("Failed to load clinical prices list:", e);
    }
}

function renderServices(services) {
    const container = document.getElementById('pricing-cards-container');
    container.innerHTML = '';

    if (services.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:var(--text-light); padding:20px;">No matching clinical services found.</p>';
        return;
    }

    services.forEach(srv => {
        const card = document.createElement('div');
        card.className = 'price-card';
        card.innerHTML = `
            <div class="price-card-header">
                <div>
                    <h4 class="price-name">${srv.name}</h4>
                    <span style="font-size:0.7rem; color:var(--primary); font-weight:600;">${srv.category}</span>
                </div>
                <span class="price-amount">$${srv.price.toFixed(2)}</span>
            </div>
            <p class="price-details">${srv.description || 'Professional medical checkup using standardized clinic instrumentation and specialized equipment.'}</p>
        `;
        card.addEventListener('click', () => {
            card.classList.toggle('expanded');
        });
        container.appendChild(card);
    });
}

// --- PRICING SEARCH & CATEGORY FILTERING ---
function handleServiceSearch() {
    filterServices();
}

function filterServices() {
    const searchVal = document.getElementById('services-search').value.toLowerCase();
    const activeTab = document.querySelector('#services-category-tabs .category-tab.active');
    const targetCategory = activeTab.getAttribute('data-category');

    let filtered = activeServiceList;

    // Filter by tab category
    if (targetCategory !== 'All') {
        filtered = filtered.filter(srv => srv.category === targetCategory);
    }

    // Filter by search bar query
    if (searchVal) {
        filtered = filtered.filter(srv => 
            srv.name.toLowerCase().includes(searchVal) || 
            (srv.description && srv.description.toLowerCase().includes(searchVal))
        );
    }

    renderServices(filtered);
}

// --- DYNAMIC SLOTS & BOOKING RESERVATION SYSTEM ---

function openBookingModal(doctorId, doctorName) {
    document.getElementById('booking-doctor-name').innerText = `Consult with ${doctorName}`;
    document.getElementById('booking-doctor-id').value = doctorId;
    
    // Set default reservation date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    const dateInput = document.getElementById('booking-date');
    dateInput.value = tomorrowStr;
    dateInput.min = new Date().toISOString().split('T')[0]; // Can't book past dates

    selectedSlot = null;
    
    // Fetch time slots immediately for the default date
    fetchAvailableSlots(doctorId, tomorrowStr);

    document.getElementById('booking-modal').style.display = 'flex';
}

async function fetchAvailableSlots(doctorId, dateStr) {
    const container = document.getElementById('booking-slots-container');
    container.innerHTML = '<p style="grid-column:span 4; text-align:center; font-size:0.8rem; color:var(--text-light);">Loading shifts...</p>';

    try {
        const response = await fetch(`/api/appointments/slots?doctor_id=${doctorId}&date=${dateStr}`);
        if (response.ok) {
            const data = await response.json();
            renderSlots(data);
        }
    } catch (e) {
        container.innerHTML = '<p style="grid-column:span 4; color:var(--danger); text-align:center;">Failed slots query.</p>';
    }
}

function renderSlots(slotsData) {
    const container = document.getElementById('booking-slots-container');
    container.innerHTML = '';

    const allSlots = slotsData.all_slots || [];
    const bookedSlots = slotsData.booked_slots || [];

    if (allSlots.length === 0) {
        container.innerHTML = '<p style="grid-column:span 4; text-align:center; font-size:0.8rem; color:var(--text-light);">No working shift slots configured for this date.</p>';
        return;
    }

    allSlots.forEach(slot => {
        const isBooked = bookedSlots.includes(slot);
        const item = document.createElement('div');
        item.className = `slot-item ${isBooked ? 'booked' : ''}`;
        item.innerText = slot;
        
        if (!isBooked) {
            item.addEventListener('click', () => {
                const activeSelected = container.querySelector('.slot-item.selected');
                if (activeSelected) activeSelected.classList.remove('selected');
                
                item.classList.add('selected');
                selectedSlot = slot;
            });
        }
        
        container.appendChild(item);
    });
}

async function handleBookingSubmit(e) {
    e.preventDefault();

    if (!selectedSlot) {
        alert("Please select an available appointment time slot.");
        return;
    }

    const doctorId = parseInt(document.getElementById('booking-doctor-id').value);
    const patientName = document.getElementById('booking-patient-name').value.trim();
    const patientPhone = document.getElementById('booking-patient-phone').value.trim();
    const bookingDate = document.getElementById('booking-date').value;

    const payload = {
        doctor_id: doctorId,
        patient_name: patientName,
        patient_phone: patientPhone,
        date: bookingDate,
        time_slot: selectedSlot
    };

    // Include Telegram details if running in Telegram
    if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
        payload.telegram_id = String(tg.initDataUnsafe.user.id);
    }

    try {
        const response = await fetch('/api/appointments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const appointment = await response.json();
            // Close reservation modal
            document.getElementById('booking-modal').style.display = 'none';
            // Open generated QR receipt
            openReceiptModal(appointment);
            // Save to local storage patient bookings history
            saveBookingToLocalStorage(appointment);
            // Reset form
            e.target.reset();
        } else {
            const err = await response.json();
            alert(`Booking Error: ${err.detail || 'Slot no longer available.'}`);
        }
    } catch (e) {
        alert("Network error, please check connection.");
    }
}

function openReceiptModal(appointment) {
    document.getElementById('receipt-booking-id').innerText = appointment.booking_id;
    document.getElementById('receipt-patient-name').innerText = appointment.patient_name;
    document.getElementById('receipt-doctor-name').innerText = appointment.doctor ? appointment.doctor.name : 'ENT Doctor';
    document.getElementById('receipt-date').innerText = appointment.date;
    document.getElementById('receipt-time').innerText = appointment.time_slot;
    
    // Set status text and visual accent colors
    const statusElem = document.getElementById('receipt-status');
    statusElem.innerText = appointment.status.toUpperCase();
    if (appointment.status === 'completed') {
        statusElem.style.background = 'var(--accent-glow)';
        statusElem.style.color = 'var(--accent)';
    } else if (appointment.status === 'cancelled') {
        statusElem.style.background = 'rgba(239, 68, 68, 0.15)';
        statusElem.style.color = 'var(--danger)';
    } else {
        statusElem.style.background = 'rgba(245, 158, 11, 0.15)';
        statusElem.style.color = 'var(--warning)';
    }

    // Clear old QR code
    const qrDiv = document.getElementById('receipt-qr-code');
    qrDiv.innerHTML = '';

    // Generate client-side QR using QRCode.js
    new QRCode(qrDiv, {
        text: appointment.qr_token,
        width: 160,
        height: 160,
        colorDark : "#0f172a",
        colorLight : "#ffffff",
        correctLevel : QRCode.CorrectLevel.H
    });

    // Provide haptic feedback inside Telegram WebApp
    if (tg && tg.HapticFeedback) {
        tg.HapticFeedback.notificationOccurred('success');
    }

    document.getElementById('receipt-modal').style.display = 'flex';
}

// Local Storage patient tracking
function saveBookingToLocalStorage(app) {
    let bookings = [];
    try {
        bookings = JSON.parse(localStorage.getItem('my_lor_bookings') || '[]');
    } catch (e) {}

    // Filter duplicates
    bookings = bookings.filter(b => b.booking_id !== app.booking_id);
    bookings.push(app);
    localStorage.setItem('my_lor_bookings', JSON.stringify(bookings));
}

function toggleMyBookingsList() {
    const listWrapper = document.getElementById('my-bookings-container');
    const container = document.getElementById('bookings-receipts-inner');
    const activeTabButton = document.getElementById('my-receipts-btn');

    if (listWrapper.style.display === 'block') {
        listWrapper.style.display = 'none';
        activeTabButton.innerText = '🎟️ My Bookings';
        activeTabButton.style.background = 'var(--panel-bg)';
        activeTabButton.style.color = 'var(--text-primary)';
        return;
    }

    // Toggle styling
    activeTabButton.innerText = '✕ Close Receipts';
    activeTabButton.style.background = 'var(--primary)';
    activeTabButton.style.color = 'white';
    listWrapper.style.display = 'block';

    // Populate local bookings list
    let bookings = [];
    try {
        bookings = JSON.parse(localStorage.getItem('my_lor_bookings') || '[]');
    } catch(e) {}

    container.innerHTML = '';
    if (bookings.length === 0) {
        container.innerHTML = '<p style="text-align:center; padding:15px; color:var(--text-light); font-size:0.85rem;">You have no active booked receipts saved in this device yet.</p>';
        return;
    }

    // Sort by newest
    bookings.reverse().forEach(b => {
        const card = document.createElement('div');
        card.className = 'price-card';
        card.style.borderLeft = '4px solid var(--primary)';
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <strong style="color:var(--primary);">${b.booking_id}</strong>
                    <div style="font-size:0.85rem; font-weight:600; margin-top:2px;">Patient: ${b.patient_name}</div>
                    <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">Doctor: ${b.doctor ? b.doctor.name : 'ENT Specialist'}</div>
                    <div style="font-size:0.75rem; color:var(--text-light); margin-top:1px;">Date: ${b.date} | Time: ${b.time_slot}</div>
                </div>
                <button class="book-now-btn" style="background:var(--accent); font-size:0.75rem; padding:4px 10px;" onclick='viewStoredReceipt("${b.booking_id}")'>
                    Show QR
                </button>
            </div>
        `;
        container.appendChild(card);
    });
}

window.viewStoredReceipt = function(bookingId) {
    let bookings = [];
    try {
        bookings = JSON.parse(localStorage.getItem('my_lor_bookings') || '[]');
    } catch(e) {}

    const app = bookings.find(b => b.booking_id === bookingId);
    if (app) {
        openReceiptModal(app);
    }
};

// --- QR CODE CAMERA SCANNER (Using html5-qrcode) ---

function startQRScanner() {
    document.getElementById('scanner-overlay').style.display = 'block';
    
    // Scroll to scanner frame
    document.getElementById('scanner-overlay').scrollIntoView({ behavior: 'smooth' });

    // Initialize scanner object
    html5QrcodeScanner = new Html5Qrcode("reader");
    const config = { fps: 10, qrbox: { width: 220, height: 220 } };

    html5QrcodeScanner.start(
        { facingMode: "environment" }, // Rear camera primary
        config,
        onScanSuccess,
        onScanFailure
    ).catch(err => {
        alert("Camera initialization error. Please grant permissions.");
        document.getElementById('scanner-overlay').style.display = 'none';
    });
}

function stopQRScanner() {
    if (html5QrcodeScanner) {
        html5QrcodeScanner.stop().then(() => {
            document.getElementById('scanner-overlay').style.display = 'none';
            html5QrcodeScanner = null;
        }).catch(err => {
            console.error("Scanner stop fail:", err);
        });
    } else {
        document.getElementById('scanner-overlay').style.display = 'none';
    }
}

async function onScanSuccess(decodedText, decodedResult) {
    // Stop scanner camera immediately on hit
    stopQRScanner();

    // decodedText contains the qr_token (e.g. TOKEN-LOR-123456-999)
    try {
        const response = await fetch(`/api/appointments/verify-qr/${decodedText}`);
        if (response.ok) {
            const appointment = await response.json();
            // Displays popup modal
            openReceiptModal(appointment);
        } else {
            alert("Invalid QR booking. Token not registered in clinic database.");
        }
    } catch (e) {
        alert("Verify API connection error.");
    }
}

function onScanFailure(error) {
    // Silent fail to keep scanning actively without flooding alerts
}

// --- FLOATING AI ASSISTANT CHAT ENGINE ---

async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const query = input.value.trim();
    if (!query) return;

    // Clear input
    input.value = '';

    // Append patient's message
    appendChatMessage('user', query);

    // Render loading indicator
    const messagesBox = document.getElementById('chat-messages-container');
    const typingBubble = document.createElement('div');
    typingBubble.className = 'chat-msg bot typing';
    typingBubble.innerText = 'Typing...';
    messagesBox.appendChild(typingBubble);
    messagesBox.scrollTop = messagesBox.scrollHeight;

    try {
        const response = await fetch('/api/ai/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: query })
        });

        // Clear typing indicator
        typingBubble.remove();

        if (response.ok) {
            const res = await response.json();
            appendChatMessage('bot', res.answer);
        } else {
            appendChatMessage('bot', "Apologies, I encountered a communication blockage. Please contact our live support bot @LorMedicalSupport.");
        }
    } catch (e) {
        typingBubble.remove();
        appendChatMessage('bot', "Network error. Please make sure the backend server is running.");
    }
}

function appendChatMessage(sender, text) {
    const container = document.getElementById('chat-messages-container');
    const msg = document.createElement('div');
    msg.className = `chat-msg ${sender}`;
    msg.innerText = text;
    container.appendChild(msg);
    container.scrollTop = container.scrollHeight;

    if (tg && tg.HapticFeedback && sender === 'bot') {
        tg.HapticFeedback.impactOccurred('light');
    }
}
