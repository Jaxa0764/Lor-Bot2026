# 🏥 LOR Medical Center - Telegram Mini App & Admin Panel

A premium, fully functional Telegram Mini App (TMA) and secure administrative dashboard designed for ENT (LOR) clinics. Built with a robust **Python FastAPI** backend and a modern responsive **HTML5, CSS3, and JavaScript** single-page application (SPA) frontend.

Features a gorgeous medical glassmorphism interface, Light/Dark mode, Leaflet.js customized maps, a dynamic doctor shift slot booking system, local device QR code receipt generator, interactive camera scanner check-in, and an integrated AI assistant.

---

## 🚀 Features

### Patient Mini App
1. **Home Section**: Styled glassmorphic clinic cards, specialties catalog, hero call-to-actions, and live clinic announcements.
2. **Specialists & Schedules**: Comprehensive doctor rosters showing profile photos, specialties, bio descriptions, and live working/lunch shifts.
3. **Dynamic Appointments Reservation**: Interactive slot picker that calculates free time blocks in real-time, avoiding double-bookings.
4. **QR Code Receipts**: Client-side SVG QR code generator (using QRCode.js) for instant check-in cards at reception.
5. **Prices & Services**: Transparent medical pricing database categorized by tab triggers, expandable accordion description panels, and live filter searches.
6. **Location & FAQ**: Customized Leaflet.js map tiles that automatically style themes matching the user's Dark/Light choice. Interactive contact feedback form.
7. **Floating AI Assistant Chatbot**: Bottom-left floating assistant that matches natural queries against NLP clinic database rules to solve patient inquiries.

### Secure Admin Panel Dashboard
1. **JWT Verification**: Token-based security that manages active administrator sessions seamlessly.
2. **Interactive Analytics Chart**: Dynamic visual graphs rendering appointment rates over the past week (powered by Chart.js).
3. **Staff Roster Manager**: Complete CRUD operations to add, modify, or delete specialist rosters, shifts, photo URLs, and phone links.
4. **Queue Board**: Full oversight of patient appointments with instant "Complete" or "Cancel" buttons that recalculate revenue statistics.
5. **Pricelist Customizer**: Live adjustments to medical category pricing and descriptions.
6. **Chatbot Rules Configurator**: Manage the keyword rules and triggers used by the ENT AI assistant.
7. **Clinic Parameters System**: Real-time management of coordinates, physical address, working hours, and social media handles.

---

## 🛠️ Project Architecture

```
Bot/
├── main.py                 # FastAPI application router & server launcher
├── database.py             # SQLite SQLAlchemy engine config
├── models.py               # Database schemas (Doctors, Services, Appointments, etc.)
├── schemas.py              # Pydantic schema constraints
├── crud.py                 # DB Queries, dynamic slots calculator & NLP query matcher
├── auth.py                 # JWT Tokens helper & Bcrypt password hashing
├── bot.py                  # Background Telegram Bot daemon runner
├── seed.py                 # Clinical database seeder
├── requirements.txt        # Python backend package versions
├── lor_clinic.db           # SQLite Database file (generated on run)
└── static/                 # Unified premium WebApp frontend assets
    ├── index.html          # HTML5 SPA structure & modal templates
    ├── css/
    │   └── styles.css      # Core stylesheet (Glassmorphic variables, loader, grid)
    └── js/
        ├── app.js          # SPA flow, Leaflet maps, QR codes, Chatbot logic
        └── admin.js        # Admin JWT verification, Chart.js metrics, dashboard CRUD
```

---

## 🔑 Administrative Credentials

- **Default Administrator Username**: `admin`
- **Default Administrator Password**: `admin123`

---

## 💻 Step-by-Step Local Setup

Ensure **Python 3.10+** is installed on your operating system.

### 1. Clone & Navigate
Open your command terminal inside the project directory:
```bash
cd Bot
```

### 2. Configure Virtual Environment
Create and activate a clean isolated Python virtual environment:

**On Windows:**
```powershell
py -m venv venv
.\venv\Scripts\activate
```

**On macOS/Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

### 3. Install Requirements
Install core packages:
```bash
pip install -r requirements.txt
```

### 4. Seed Clinical Database
Generate SQLite schemas and load default professional ENT clinics data:
```bash
python seed.py
```

### 5. Launch FastAPI Application
Start the Uvicorn web server hosting both REST APIs, background Telegram Bot task, and static SPA files:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Open your web browser and navigate to:
👉 **[http://127.0.0.1:8000/](http://127.0.0.1:8000/)**

---

## 🤖 Telegram Bot Integration & TMA Setup

To link this Mini App with a live Telegram bot:
1. Contact `@BotFather` on Telegram and create a new bot to receive an **API Token**.
2. Run `/newapp` inside `@BotFather` to configure your **Telegram Mini App**.
3. Set the WebApp URL to your public server address (e.g., `https://yourdomain.com/` or an ngrok secure tunnel pointing to `http://127.0.0.1:8000/`).
4. Set the following environment variables on your server before starting the app:
   ```bash
   export TELEGRAM_BOT_TOKEN="your_bot_token_here"
   export MINI_APP_URL="https://your_tma_domain.com/"
   ```
5. When a user sends `/start` to the bot, it will return a welcome card with an inline keyboard button that opens the **LOR Medical Center** Mini App!

---

## 🏥 Key REST API Endpoints

### Administrative Auth
- `POST /api/auth/login` - Validate admin login. Returns JWT token.
- `GET /api/auth/verify` - Verify active JWT session token.

### Doctors & Rosters
- `GET /api/doctors` - Get active doctors for client scheduling.
- `POST /api/doctors` - Add a doctor profile (Admin only).
- `PUT /api/doctors/{id}` - Update doctor shifts or bios (Admin only).
- `DELETE /api/doctors/{id}` - Delete specialist profile (Admin only).

### Appointments & Slots
- `GET /api/appointments/slots` - Query remaining 30-min booking slots.
- `POST /api/appointments` - Book a slot. Auto-registers user & generates booking tokens.
- `GET /api/appointments/verify-qr/{qr_token}` - Look up booking status via scanned QR code.
- `PUT /api/appointments/{booking_id}/status` - Mark appointment as completed/cancelled (Admin only).

### AI Assistant Chatbot
- `POST /api/ai/ask` - Send query. Matches NLP keyword rules to solve issues.
- `GET /api/ai/faqs` - Fetch all Q&As (Admin only).
- `POST /api/ai/faqs` - Create dynamic AI answer rules (Admin only).
