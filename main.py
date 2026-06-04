import os
from typing import List
from fastapi import FastAPI, Depends, HTTPException, status, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

import models
import schemas
import crud
import auth
import bot
from database import engine, Base, get_db

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="LOR Medical Center API",
    description="Professional Telegram Mini App backend for ENT clinics",
    version="1.0.0"
)

# CORS setup to allow access from any domain (critical for Telegram WebApp environment)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Header scheme for Admin authorization
api_key_header = APIKeyHeader(name="Authorization", auto_error=False)

def get_current_admin(token_header: str = Depends(api_key_header), db: Session = Depends(get_db)):
    if not token_header or not token_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header"
        )
    
    token = token_header.split(" ")[1]
    username = auth.verify_access_token(token)
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, expired or revoked authentication token"
        )
    
    admin = crud.get_admin_by_username(db, username)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin account does not exist"
        )
    return admin

# FastAPI Startup Event: Start the background Telegram Bot
@app.on_event("startup")
async def startup_event():
    print("FastAPI Application Booting Up...")
    # Launch Telegram Bot inside a separate daemon thread
    bot.start_bot_thread()

# ----------------- AUTH ROUTER -----------------

@app.post("/api/auth/login", response_model=schemas.Token)
def login(login_in: schemas.AdminLogin, db: Session = Depends(get_db)):
    admin = crud.get_admin_by_username(db, login_in.username)
    if not admin or not auth.verify_password(login_in.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    access_token = auth.create_access_token(subject=admin.username)
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/api/auth/verify", response_model=schemas.AdminResponse)
def verify_token(current_admin: models.Admin = Depends(get_current_admin)):
    return current_admin

# ----------------- CLINIC SETTINGS ROUTER -----------------

@app.get("/api/settings")
def get_clinic_settings(db: Session = Depends(get_db)):
    return crud.get_clinic_settings(db)

@app.put("/api/settings/{key}", response_model=schemas.ClinicSettingResponse)
def update_setting(key: str, setting_in: schemas.ClinicSettingUpdate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.update_clinic_setting(db, key, setting_in.value)

# ----------------- DOCTOR ROUTER -----------------

@app.get("/api/doctors", response_model=List[schemas.DoctorResponse])
def get_active_doctors(db: Session = Depends(get_db)):
    return crud.get_doctor_all(db, include_inactive=False)

@app.get("/api/doctors/all", response_model=List[schemas.DoctorResponse])
def get_all_doctors(current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.get_doctor_all(db, include_inactive=True)

@app.get("/api/doctors/{doctor_id}", response_model=schemas.DoctorResponse)
def get_doctor_by_id(doctor_id: int, db: Session = Depends(get_db)):
    doctor = crud.get_doctor(db, doctor_id)
    if not doctor:
        raise HTTPException(status_code=404, detail="ENT Specialist not found")
    return doctor

@app.post("/api/doctors", response_model=schemas.DoctorResponse)
def add_new_doctor(doctor_in: schemas.DoctorCreate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.create_doctor(db, doctor_in)

@app.put("/api/doctors/{doctor_id}", response_model=schemas.DoctorResponse)
def edit_doctor_profile(doctor_id: int, doctor_in: schemas.DoctorUpdate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    doctor = crud.update_doctor(db, doctor_id, doctor_in)
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    return doctor

@app.delete("/api/doctors/{doctor_id}")
def remove_doctor_profile(doctor_id: int, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    success = crud.delete_doctor(db, doctor_id)
    if not success:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return {"message": "Doctor deleted successfully"}

# ----------------- SERVICES ROUTER -----------------

@app.get("/api/services", response_model=List[schemas.ServiceResponse])
def get_active_services(db: Session = Depends(get_db)):
    return crud.get_services_all(db, include_inactive=False)

@app.get("/api/services/all", response_model=List[schemas.ServiceResponse])
def get_all_services(current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.get_services_all(db, include_inactive=True)

@app.post("/api/services", response_model=schemas.ServiceResponse)
def add_new_service(service_in: schemas.ServiceCreate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.create_service(db, service_in)

@app.put("/api/services/{service_id}", response_model=schemas.ServiceResponse)
def edit_service_pricing(service_id: int, service_in: schemas.ServiceUpdate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    service = crud.update_service(db, service_id, service_in)
    if not service:
        raise HTTPException(status_code=404, detail="Medical service not found")
    return service

@app.delete("/api/services/{service_id}")
def remove_service(service_id: int, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    success = crud.delete_service(db, service_id)
    if not success:
        raise HTTPException(status_code=404, detail="Service not found")
    return {"message": "Service deleted successfully"}

# ----------------- APPOINTMENTS ROUTER -----------------

@app.get("/api/appointments", response_model=List[schemas.AppointmentResponse])
def get_all_clinic_appointments(current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.get_appointments_all(db)

@app.get("/api/appointments/slots")
def get_doctor_available_slots(doctor_id: int, date: str, db: Session = Depends(get_db)):
    # Returns slots { "all_slots": [], "booked_slots": [], "free_slots": [] }
    return crud.get_available_slots_for_doctor(db, doctor_id, date)

@app.post("/api/appointments", response_model=schemas.AppointmentResponse)
def book_appointment(app_in: schemas.AppointmentCreate, db: Session = Depends(get_db)):
    try:
        return crud.create_appointment(db, app_in)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.put("/api/appointments/{booking_id}/status", response_model=schemas.AppointmentResponse)
def change_appointment_status(booking_id: str, status_data: schemas.ClinicSettingUpdate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    # status_data.value contains new status: pending, completed, cancelled
    appointment = crud.update_appointment_status(db, booking_id, status_data.value)
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment booking not found")
    return appointment

@app.get("/api/appointments/verify-qr/{qr_token}", response_model=schemas.AppointmentResponse)
def verify_qr_booking_token(qr_token: str, db: Session = Depends(get_db)):
    appointment = crud.get_appointment_by_qr_token(db, qr_token)
    if not appointment:
        raise HTTPException(status_code=404, detail="Invalid QR Booking Token or appointment record missing")
    return appointment

# ----------------- AI CHATBOT ROUTER -----------------

@app.post("/api/ai/ask", response_model=schemas.AIQueryResponse)
def consult_ai_assistant(query_in: schemas.AIQueryRequest, db: Session = Depends(get_db)):
    return crud.query_ai_assistant(db, query_in.query)

@app.get("/api/ai/faqs", response_model=List[schemas.AIFAQResponse])
def get_all_ai_faqs(current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.get_aifaq_all(db)

@app.post("/api/ai/faqs", response_model=schemas.AIFAQResponse)
def add_new_ai_faq(faq_in: schemas.AIFAQCreate, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.create_aifaq(db, faq_in)

@app.delete("/api/ai/faqs/{faq_id}")
def remove_ai_faq(faq_id: int, current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    success = crud.delete_aifaq(db, faq_id)
    if not success:
        raise HTTPException(status_code=404, detail="AI Q&A rule not found")
    return {"message": "AI FAQ rule deleted successfully"}

# ----------------- ANALYTICS DASHBOARD ROUTER -----------------

@app.get("/api/analytics", response_model=schemas.DashboardStats)
def get_clinic_analytics_dashboard(current_admin: models.Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return crud.get_dashboard_stats(db)

# ----------------- STATIC WEBSERVER ROUTING -----------------

# Ensure static directories exist
os.makedirs("miniapp", exist_ok=True)
os.makedirs("miniapp/css", exist_ok=True)
os.makedirs("miniapp/js", exist_ok=True)

# Mount the static files router to serve css, js and local files
app.mount("/css", StaticFiles(directory="miniapp/css"), name="css")
app.mount("/js", StaticFiles(directory="miniapp/js"), name="js")
app.mount("/static", StaticFiles(directory="miniapp"), name="static")

@app.get("/")
def read_root():
    """Serves the primary Single Page Application directly as index file."""
    return FileResponse("miniapp/index.html")
