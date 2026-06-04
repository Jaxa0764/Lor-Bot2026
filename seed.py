from sqlalchemy.orm import Session
from database import engine, SessionLocal, Base
import models
import auth
import schemas
import crud

def seed_database():
    # Recreate tables
    print("Recreating database tables...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    
    db: Session = SessionLocal()
    try:
        # 1. Seed Admin
        print("Seeding default administrator account...")
        admin_data = schemas.AdminCreate(
            username="admin",
            password="admin123",
            role="superadmin"
        )
        crud.create_admin(db, admin_data)
        
        # 2. Seed Clinic Settings
        print("Seeding clinic configuration settings...")
        settings = {
            "clinic_name": "LOR Medical Center",
            "phone": "+998 90 123 45 67",
            "telegram_support": "@LorMedicalSupport",
            "email": "info@lormedcenter.uz",
            "address": "12 Chilanzar Street, Tashkent, Uzbekistan",
            "working_hours": "Monday - Sunday: 09:00 AM - 06:00 PM",
            "coordinates": "41.2825,69.2133"  # Tashkent coordinates
        }
        for k, v in settings.items():
            crud.update_clinic_setting(db, k, v)
            
        # 3. Seed Doctors
        print("Seeding ENT specialist profiles...")
        doctors = [
            schemas.DoctorCreate(
                name="Dr. Jakhongir Axmedov",
                specialty="Chief ENT Surgeon",
                info="Over 15 years of clinical experience in advanced microscopic ear surgery and nasal airway reconstructions. Graduate of Tashkent Medical Academy.",
                arrival_time="09:00",
                leaving_time="18:00",
                lunch_break="13:00-14:00",
                photo_url="https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=250&h=250&fit=crop",
                telegram_link="https://t.me/LorDrAxmedov",
                phone="+998 90 111 22 33",
                is_active=True
            ),
            schemas.DoctorCreate(
                name="Dr. Malika Rustamova",
                specialty="Pediatric Otolaryngologist",
                info="Dedicated pediatric ear, nose, and throat expert. Highly popular for children's airway treatments using modern gentle laser and ultrasound therapies.",
                arrival_time="10:00",
                leaving_time="17:00",
                lunch_break="13:00-14:00",
                photo_url="https://images.unsplash.com/photo-1594824813573-246434de83fb?w=250&h=250&fit=crop",
                telegram_link="https://t.me/DrMalikaLor",
                phone="+998 90 222 33 44",
                is_active=True
            ),
            schemas.DoctorCreate(
                name="Dr. Sardor Alimov",
                specialty="Hearing & Balance Expert (Otologist)",
                info="Specialist in diagnostics of adult/pediatric hearing threshold limits, advanced audiometry test mapping, tinnitus relief, and vestibular balance disorders.",
                arrival_time="09:00",
                leaving_time="16:00",
                lunch_break="12:00-12:30",
                photo_url="https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=250&h=250&fit=crop",
                telegram_link="https://t.me/DrSardorAudio",
                phone="+998 90 333 44 55",
                is_active=True
            )
        ]
        for doc in doctors:
            crud.create_doctor(db, doc)
            
        # 4. Seed Services & Prices
        print("Seeding services and clinical price directory...")
        services = [
            # Consultations
            schemas.ServiceCreate(
                name="Primary ENT Consultation",
                category="Consultation",
                description="Comprehensive diagnosis of ear, nose, throat using full HD endoscope and microscopic tools.",
                price=30.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Secondary/Follow-up Exam",
                category="Consultation",
                description="Follow-up review to evaluate recovery rates, adjust prescriptions, and clean dressings.",
                price=15.0,
                is_active=True
            ),
            
            # Operations
            schemas.ServiceCreate(
                name="Laser Septoplasty",
                category="Operations",
                description="High-precision laser correction of nasal septum deviation. Minimizes bleeding and pain.",
                price=450.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Tonsil removal (Tonsillectomy)",
                category="Operations",
                description="Surgical excision of chronically infected tonsils under general anesthesia.",
                price=350.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Pediatric Adenoidectomy",
                category="Operations",
                description="Microscopic child adenoid removal to restore nose breathing and prevent ear infections.",
                price=280.0,
                is_active=True
            ),
            
            # Tests
            schemas.ServiceCreate(
                name="Comprehensive Audiometry Test",
                category="Tests",
                description="Computerized testing of hearing limits and frequencies in a fully soundproof booth.",
                price=25.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="HD Sinus Endoscopy",
                category="Tests",
                description="Fibreoptic imaging camera check to diagnose sinus blockages, polyps, or micro-bleeding.",
                price=20.0,
                is_active=True
            ),
            
            # Room prices
            schemas.ServiceCreate(
                name="Deluxe Stay Ward (Daily)",
                category="Room prices",
                description="Semi-private medical recovery room containing dynamic monitors, smart TV, complimentary diet meals, and nurse page system.",
                price=75.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Standard Stay Ward (Daily)",
                category="Room prices",
                description="Shared patient recovery ward with nurse page system and standard climate control.",
                price=40.0,
                is_active=True
            ),
            
            # Emergency
            schemas.ServiceCreate(
                name="Nasal Bleeding Cauterization",
                category="Emergency services",
                description="Immediate chemical or electrocautery control of active bleeding vessels inside nasal wall.",
                price=60.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Acute Ear Pain Relief & Ear Washing",
                category="Emergency services",
                description="Instant micro-wash, pressure leveling, and localized anesthetic drops for severe pain issues.",
                price=50.0,
                is_active=True
            ),
            
            # Additional
            schemas.ServiceCreate(
                name="Post-Op Medicated Sinus Rinse",
                category="Additional expenses",
                description="Antiseptic and anti-inflammatory lavage for accelerated healing after nasal surgery.",
                price=10.0,
                is_active=True
            ),
            schemas.ServiceCreate(
                name="Surgical Stitch Removal",
                category="Additional expenses",
                description="Gentle sterile extraction of surgical sutures from post-operation areas.",
                price=15.0,
                is_active=True
            )
        ]
        for srv in services:
            crud.create_service(db, srv)
            
        # 5. Seed AI FAQs
        print("Seeding AI Medical chatbot knowledge base...")
        faqs = [
            schemas.AIFAQCreate(
                question="What are your working hours?",
                answer="LOR Medical Center is open Monday through Sunday, from 09:00 AM to 06:00 PM (18:00). Emergency support is available 24/7 online via our support line at @LorMedicalSupport.",
                keywords="hours, open, time, close, schedule, working, calendar, days"
            ),
            schemas.AIFAQCreate(
                question="Where is the clinic located?",
                answer="We are located at 12 Chilanzar Street, Tashkent, Uzbekistan. You can view our live interactive Leaflet map and route directions on the Location tab of this Mini App!",
                keywords="location, address, map, where, find, city, place, street"
            ),
            schemas.AIFAQCreate(
                question="Who is the chief doctor?",
                answer="Our chief surgeon is Dr. Jakhongir Axmedov, a distinguished specialist with 15+ years of experience in ear surgeries and deviated septums. You can read his full schedule and reserve slots under the Appointments tab!",
                keywords="chief, head, surgeon, jakhongir, axmedov, director, doctor"
            ),
            schemas.AIFAQCreate(
                question="Do you have pediatric/children services?",
                answer="Yes, absolutely! Dr. Malika Rustamova is our dedicated Pediatric Otolaryngologist specializing in children's ear, nose, and throat care. Kids love her gentle, laser-based treatments!",
                keywords="pediatric, kids, child, children, malika, rustamova, baby, infant"
            ),
            schemas.AIFAQCreate(
                question="How much does a consultation cost?",
                answer="A primary ENT consultation using modern micro-endoscopy is $30. Follow-up visits are $15. Check our complete, transparent pricelist under the Prices & Services tab!",
                keywords="cost, price, expensive, consult, consultation, pay, fee, dollar, sum, cash"
            ),
            schemas.AIFAQCreate(
                question="How do I book an appointment?",
                answer="It's simple! Click on the 'Schedule' (Appointments) tab, select your preferred doctor, pick an open date and a convenient 30-minute time slot, fill in your name and phone, then hit book! You will get an instant QR code receipt.",
                keywords="book, reserve, appointment, slot, date, queue, schedule, qr, registration"
            ),
            schemas.AIFAQCreate(
                question="What operations do you perform?",
                answer="We specialize in Laser Septoplasty (septum alignment), Tonsillectomy (tonsil extraction), and Pediatric Adenoidectomy. Explore clinical operation details on our Prices tab, or write to our support bot.",
                keywords="operations, surgery, operate, cut, tonsil, septum, nose, laser, tonsils, adenoids"
            )
        ]
        for faq in faqs:
            crud.create_aifaq(db, faq)
            
        print("Database seeded successfully with all tables initialized!")
    except Exception as e:
        print(f"Error seeding database: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
