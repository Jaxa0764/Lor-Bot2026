from sqlalchemy.orm import Session
import models
import schemas
import auth
import datetime
import random

# Admin CRUD
def get_admin_by_username(db: Session, username: str):
    return db.query(models.Admin).filter(models.Admin.username == username).first()

def create_admin(db: Session, admin_in: schemas.AdminCreate):
    password_hash = auth.get_password_hash(admin_in.password)
    db_admin = models.Admin(
        username=admin_in.username,
        password_hash=password_hash,
        role=admin_in.role
    )
    db.add(db_admin)
    db.commit()
    db.refresh(db_admin)
    return db_admin

# User CRUD
def get_user_by_telegram_id(db: Session, telegram_id: str):
    return db.query(models.User).filter(models.User.telegram_id == telegram_id).first()

def create_user(db: Session, user_in: schemas.UserCreate):
    db_user = models.User(
        telegram_id=user_in.telegram_id,
        username=user_in.username,
        first_name=user_in.first_name,
        last_name=user_in.last_name,
        phone=user_in.phone
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def get_or_create_user(db: Session, user_in: schemas.UserCreate):
    if not user_in.telegram_id:
        # Create non-telegram mock user
        return create_user(db, user_in)
    
    db_user = get_user_by_telegram_id(db, user_in.telegram_id)
    if db_user:
        # Update user details if they changed
        db_user.username = user_in.username or db_user.username
        db_user.first_name = user_in.first_name or db_user.first_name
        db_user.last_name = user_in.last_name or db_user.last_name
        if user_in.phone:
            db_user.phone = user_in.phone
        db.commit()
        db.refresh(db_user)
        return db_user
    return create_user(db, user_in)

# Doctor CRUD
def get_doctor(db: Session, doctor_id: int):
    return db.query(models.Doctor).filter(models.Doctor.id == doctor_id, models.Doctor.is_active == True).first()

def get_doctor_all(db: Session, include_inactive: bool = False):
    query = db.query(models.Doctor)
    if not include_inactive:
        query = query.filter(models.Doctor.is_active == True)
    return query.all()

def create_doctor(db: Session, doctor_in: schemas.DoctorCreate):
    db_doctor = models.Doctor(**doctor_in.model_dump())
    db.add(db_doctor)
    db.commit()
    db.refresh(db_doctor)
    return db_doctor

def update_doctor(db: Session, doctor_id: int, doctor_in: schemas.DoctorUpdate):
    db_doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not db_doctor:
        return None
    
    update_data = doctor_in.model_dump(exclude_unset=True)
    for key, val in update_data.items():
        setattr(db_doctor, key, val)
        
    db.commit()
    db.refresh(db_doctor)
    return db_doctor

def delete_doctor(db: Session, doctor_id: int):
    db_doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not db_doctor:
        return False
    db.delete(db_doctor)
    db.commit()
    return True

# Service CRUD
def get_service(db: Session, service_id: int):
    return db.query(models.Service).filter(models.Service.id == service_id).first()

def get_services_all(db: Session, include_inactive: bool = False):
    query = db.query(models.Service)
    if not include_inactive:
        query = query.filter(models.Service.is_active == True)
    return query.all()

def create_service(db: Session, service_in: schemas.ServiceCreate):
    db_service = models.Service(**service_in.model_dump())
    db.add(db_service)
    db.commit()
    db.refresh(db_service)
    return db_service

def update_service(db: Session, service_id: int, service_in: schemas.ServiceUpdate):
    db_service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not db_service:
        return None
    
    update_data = service_in.model_dump(exclude_unset=True)
    for key, val in update_data.items():
        setattr(db_service, key, val)
        
    db.commit()
    db.refresh(db_service)
    return db_service

def delete_service(db: Session, service_id: int):
    db_service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not db_service:
        return False
    db.delete(db_service)
    db.commit()
    return True

# AI Chatbot CRUD
def get_aifaq_all(db: Session):
    return db.query(models.AIFAQ).all()

def create_aifaq(db: Session, aifaq_in: schemas.AIFAQCreate):
    db_aifaq = models.AIFAQ(**aifaq_in.model_dump())
    db.add(db_aifaq)
    db.commit()
    db.refresh(db_aifaq)
    return db_aifaq

def delete_aifaq(db: Session, aifaq_id: int):
    db_faq = db.query(models.AIFAQ).filter(models.AIFAQ.id == aifaq_id).first()
    if not db_faq:
        return False
    db.delete(db_faq)
    db.commit()
    return True

def query_ai_assistant(db: Session, user_query: str) -> dict:
    faqs = db.query(models.AIFAQ).all()
    if not faqs:
        return {"answer": "I am the LOR Medical Center assistant. How can I help you today? Please feel free to ask about our doctors, working hours, and services.", "matched": False}
    
    query_lower = user_query.lower()
    query_words = set(query_lower.split())
    
    best_faq = None
    best_score = 0
    
    for faq in faqs:
        score = 0
        # Check direct keyword match
        if faq.keywords:
            keywords = [k.strip().lower() for k in faq.keywords.split(",")]
            for kw in keywords:
                if kw in query_lower:
                    score += 5  # Strong keyword match weight
        
        # Check word overlaps in question
        q_words = set(faq.question.lower().split())
        overlap = query_words.intersection(q_words)
        score += len(overlap) * 2
        
        # Simple match if entire question is inside query or vice-versa
        if faq.question.lower() in query_lower:
            score += 10
            
        if score > best_score:
            best_score = score
            best_faq = faq
            
    # Set threshold score for matches
    if best_faq and best_score >= 2:
        # Increment click count for analytics
        best_faq.click_count += 1
        db.commit()
        return {"answer": best_faq.answer, "matched": True}
        
    # Default fallback answer
    return {
        "answer": "Thank you for asking! I'm here to support you. For general clinic inquiries: our phone number is +998 90 123 45 67, or write to our support bot at @LorMedicalSupport. We're open everyday 9:00 AM - 6:00 PM.",
        "matched": False
    }

# Appointment CRUD
def get_appointment_by_booking_id(db: Session, booking_id: str):
    return db.query(models.Appointment).filter(models.Appointment.booking_id == booking_id).first()

def get_appointment_by_qr_token(db: Session, qr_token: str):
    return db.query(models.Appointment).filter(models.Appointment.qr_token == qr_token).first()

def get_appointments_all(db: Session):
    return db.query(models.Appointment).order_by(models.Appointment.date.desc(), models.Appointment.time_slot.desc()).all()

def update_appointment_status(db: Session, booking_id: str, status: str):
    db_appointment = get_appointment_by_booking_id(db, booking_id)
    if not db_appointment:
        return None
    db_appointment.status = status
    db.commit()
    db.refresh(db_appointment)
    return db_appointment

# Dynamic Slot Calculations
def parse_time(time_str: str) -> datetime.time:
    parts = time_str.split(":")
    return datetime.time(int(parts[0]), int(parts[1]))

def calculate_time_slots(arrival_time: str, leaving_time: str, lunch_break: str) -> list:
    """
    Splits the working day into 30 minute segments and filters out the lunch break.
    """
    slots = []
    try:
        start_dt = datetime.datetime.strptime(arrival_time, "%H:%M")
        end_dt = datetime.datetime.strptime(leaving_time, "%H:%M")
        
        lunch_start = None
        lunch_end = None
        if lunch_break and "-" in lunch_break:
            parts = lunch_break.split("-")
            lunch_start = datetime.datetime.strptime(parts[0].strip(), "%H:%M")
            lunch_end = datetime.datetime.strptime(parts[1].strip(), "%H:%M")
            
        current = start_dt
        while current + datetime.timedelta(minutes=30) <= end_dt:
            slot_str = current.strftime("%H:%M")
            
            # Check if this slot overlaps with lunch break
            is_lunch = False
            if lunch_start and lunch_end:
                # Slot is during lunch if current starts at or after lunch_start and before lunch_end
                if current >= lunch_start and current < lunch_end:
                    is_lunch = True
            
            if not is_lunch:
                slots.append(slot_str)
                
            current += datetime.timedelta(minutes=30)
    except Exception:
        # Safe fallback defaults if values are malformed
        slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", 
                 "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"]
    return slots

def get_available_slots_for_doctor(db: Session, doctor_id: int, date_str: str):
    """
    Returns lists of:
    - total slots available (calculated based on times)
    - booked slots (fetched from database)
    - free slots (total minus booked)
    """
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor or not doctor.is_active:
        return []
    
    # Calculate all potential working slots
    all_slots = calculate_time_slots(doctor.arrival_time, doctor.leaving_time, doctor.lunch_break)
    
    # Query booked appointments for this doctor on this day
    booked = db.query(models.Appointment.time_slot).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.date == date_str,
        models.Appointment.status != "cancelled"
    ).all()
    
    booked_slots = [b[0] for b in booked]
    free_slots = [slot for slot in all_slots if slot not in booked_slots]
    
    return {
        "all_slots": all_slots,
        "booked_slots": booked_slots,
        "free_slots": free_slots
    }

def create_appointment(db: Session, app_in: schemas.AppointmentCreate):
    # Verify slot is not already booked
    availability = get_available_slots_for_doctor(db, app_in.doctor_id, app_in.date)
    if app_in.time_slot not in availability["free_slots"]:
        raise ValueError("Selected time slot is no longer available.")
        
    # Find or register user
    user = None
    if app_in.telegram_id:
        user = get_or_create_user(db, schemas.UserCreate(
            telegram_id=app_in.telegram_id,
            first_name=app_in.patient_name,
            phone=app_in.patient_phone
        ))
        
    # Generate booking ID and QR token
    booking_id = f"LOR-{random.randint(100000, 999999)}"
    # Ensure uniqueness
    while db.query(models.Appointment).filter(models.Appointment.booking_id == booking_id).first() is not None:
        booking_id = f"LOR-{random.randint(100000, 999999)}"
        
    qr_token = f"TOKEN-{booking_id}-{random.randint(100, 999)}"
    
    db_app = models.Appointment(
        booking_id=booking_id,
        user_id=user.id if user else None,
        doctor_id=app_in.doctor_id,
        patient_name=app_in.patient_name,
        patient_phone=app_in.patient_phone,
        date=app_in.date,
        time_slot=app_in.time_slot,
        qr_token=qr_token,
        status="pending"
    )
    db.add(db_app)
    db.commit()
    db.refresh(db_app)
    return db_app

# Settings CRUD
def get_clinic_settings(db: Session):
    settings = db.query(models.ClinicSetting).all()
    return {s.key: s.value for s in settings}

def update_clinic_setting(db: Session, key: str, value: str):
    db_setting = db.query(models.ClinicSetting).filter(models.ClinicSetting.key == key).first()
    if db_setting:
        db_setting.value = value
    else:
        db_setting = models.ClinicSetting(key=key, value=value)
        db.add(db_setting)
    db.commit()
    db.refresh(db_setting)
    return db_setting

# Dashboard stats calculations
def get_dashboard_stats(db: Session) -> dict:
    total_apps = db.query(models.Appointment).count()
    pending = db.query(models.Appointment).filter(models.Appointment.status == "pending").count()
    completed = db.query(models.Appointment).filter(models.Appointment.status == "completed").count()
    cancelled = db.query(models.Appointment).filter(models.Appointment.status == "cancelled").count()
    
    total_docs = db.query(models.Doctor).count()
    total_servs = db.query(models.Service).count()
    total_usrs = db.query(models.User).count()
    
    # Calculate revenue (completed appointments * average base service cost or consulting fee of $30)
    # Let's say each completed consultation is $30
    revenue = completed * 30.0
    
    # Create dynamic daily appointment stats for the past 7 days for the Chart.js
    daily_stats = []
    today = datetime.date.today()
    for i in range(6, -1, -1):
        day = today - datetime.timedelta(days=i)
        day_str = day.strftime("%Y-%m-%d")
        count = db.query(models.Appointment).filter(models.Appointment.date == day_str).count()
        daily_stats.append({"date": day.strftime("%b %d"), "count": count})
        
    return {
        "total_appointments": total_apps,
        "pending_appointments": pending,
        "completed_appointments": completed,
        "cancelled_appointments": cancelled,
        "total_doctors": total_docs,
        "total_services": total_servs,
        "total_users": total_usrs,
        "revenue": revenue,
        "daily_stats": daily_stats
    }
