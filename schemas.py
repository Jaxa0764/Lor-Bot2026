from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

# Admin Schemas
class AdminLogin(BaseModel):
    username: str
    password: str

class AdminCreate(BaseModel):
    username: str
    password: str
    role: Optional[str] = "admin"

class AdminResponse(BaseModel):
    id: int
    username: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

# User Schemas
class UserBase(BaseModel):
    telegram_id: Optional[str] = None
    username: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Doctor Schemas
class DoctorBase(BaseModel):
    name: str
    specialty: str = "Otolaryngologist (ENT)"
    info: Optional[str] = None
    arrival_time: str = "09:00"
    leaving_time: str = "18:00"
    lunch_break: str = "13:00-14:00"
    photo_url: Optional[str] = None
    telegram_link: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool = True

class DoctorCreate(DoctorBase):
    pass

class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    specialty: Optional[str] = None
    info: Optional[str] = None
    arrival_time: Optional[str] = None
    leaving_time: Optional[str] = None
    lunch_break: Optional[str] = None
    photo_url: Optional[str] = None
    telegram_link: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None

class DoctorResponse(DoctorBase):
    id: int

    class Config:
        from_attributes = True

# Service Schemas
class ServiceBase(BaseModel):
    name: str
    category: str  # Consultation, Operations, Tests, Room, Emergency, Additional
    description: Optional[str] = None
    price: float
    is_active: bool = True

class ServiceCreate(ServiceBase):
    pass

class ServiceUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    is_active: Optional[bool] = None

class ServiceResponse(ServiceBase):
    id: int

    class Config:
        from_attributes = True

# Appointment Schemas
class AppointmentBase(BaseModel):
    patient_name: str
    patient_phone: str
    date: str  # YYYY-MM-DD
    time_slot: str  # HH:MM

class AppointmentCreate(AppointmentBase):
    doctor_id: int
    telegram_id: Optional[str] = None

class AppointmentResponse(BaseModel):
    id: int
    booking_id: str
    doctor_id: int
    doctor: Optional[DoctorResponse] = None
    patient_name: str
    patient_phone: str
    date: str
    time_slot: str
    qr_token: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

# AI Chatbot Q&A Schemas
class AIFAQBase(BaseModel):
    question: str
    answer: str
    keywords: Optional[str] = None

class AIFAQCreate(AIFAQBase):
    pass

class AIFAQResponse(AIFAQBase):
    id: int
    click_count: int

    class Config:
        from_attributes = True

class AIQueryRequest(BaseModel):
    query: str

class AIQueryResponse(BaseModel):
    answer: str
    matched: bool

# Clinic Settings Schemas
class ClinicSettingBase(BaseModel):
    key: str
    value: str

class ClinicSettingUpdate(BaseModel):
    value: str

class ClinicSettingResponse(ClinicSettingBase):
    id: int

    class Config:
        from_attributes = True

# Analytics dashboard schemas
class DashboardStats(BaseModel):
    total_appointments: int
    pending_appointments: int
    completed_appointments: int
    cancelled_appointments: int
    total_doctors: int
    total_services: int
    total_users: int
    revenue: float
    daily_stats: List[dict]  # Lists coordinates for Chart.js
