"""
RegeneraTrack AI - Normalized SQLAlchemy Database Models

Defines 9 normalized PostgreSQL-compatible ORM tables:
1. users: Accounts, roles (doctor, admin, researcher), authentication
2. patients: Patient records, medical background, lifestyle risk factors
3. clinical_data: Periodontal parameters (probing depth, CAL, BOP, mobility, furcation)
4. biomarkers: Inflammatory & bone metabolism lab values (IL-6, IL-1β, TNF-α, MMP-8, CRP, Vit D, HbA1c, OPG, RANKL)
5. cbct_files: CBCT / DICOM scan file records & image processing status
6. predictions: AI multi-modal outputs (probability %, risk, confidence %, bone gain mm, healing score, SHAP XAI JSON)
7. reports: Generated medical report metadata & doctor notes
8. audit_logs: System access, security & audit trail
9. settings: Hospital configuration, AI threshold tuning, app preferences
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Text,
    DateTime,
    ForeignKey,
    Boolean,
    JSON,
)
from sqlalchemy.orm import relationship

from database.connection import Base


class User(Base):
    """User account model supporting Role-Based Access Control (RBAC)."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), default="doctor")  # doctor, admin, researcher
    is_active = Column(Boolean, default=True)
    last_login = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class Patient(Base):
    """Patient demographic and medical history model."""

    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(String(50), unique=True, index=True, nullable=False)  # PT-2026-XXXX
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    full_name = Column(String(255), nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(String(20), nullable=False)
    date_of_birth = Column(String(10), nullable=False)  # YYYY-MM-DD
    email = Column(String(255), nullable=True)
    phone = Column(String(30), nullable=True)
    address = Column(Text, nullable=True)

    # Risk Factors & Systemic Health
    medical_history = Column(Text, nullable=True)
    smoking_status = Column(String(50), default="non_smoker")  # non_smoker, light_smoker, heavy_smoker
    diabetes_status = Column(String(50), default="none")  # none, type_1, type_2
    blood_pressure = Column(String(50), default="120/80")
    medications = Column(Text, nullable=True)
    consent_given = Column(Boolean, default=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    clinical_records = relationship("ClinicalData", back_populates="patient", cascade="all, delete-orphan")
    biomarker_records = relationship("Biomarker", back_populates="patient", cascade="all, delete-orphan")
    cbct_files = relationship("CBCTFile", back_populates="patient", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="patient", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="patient", cascade="all, delete-orphan")


class ClinicalData(Base):
    """Clinical examination parameters model."""

    __tablename__ = "clinical_data"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    pocket_depth = Column(Float, nullable=True)  # mm (probing depth)
    clinical_attachment_loss = Column(Float, nullable=True)  # mm (CAL)
    bleeding_on_probing = Column(Boolean, default=False)
    plaque_index = Column(Float, nullable=True)  # 0-3 scale
    bone_loss_percentage = Column(Float, nullable=True)  # %
    tooth_mobility = Column(Integer, default=0)  # Grade 0-3
    furcation_involvement = Column(Integer, default=0)  # Class 0-3
    tooth_number = Column(String(10), nullable=True)  # FDI/Universal number
    notes = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="clinical_records")


class Biomarker(Base):
    """Biomarker laboratory results model."""

    __tablename__ = "biomarkers"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    il_6 = Column(Float, nullable=True)  # Interleukin-6 (pg/mL)
    il_1beta = Column(Float, nullable=True)  # Interleukin-1β (pg/mL)
    tnf_alpha = Column(Float, nullable=True)  # TNF-α (pg/mL)
    mmp_8 = Column(Float, nullable=True)  # MMP-8 (ng/mL)
    crp = Column(Float, nullable=True)  # C-Reactive Protein (mg/L)
    vitamin_d = Column(Float, nullable=True)  # Vitamin D (ng/mL)
    hba1c = Column(Float, nullable=True)  # HbA1c (%)
    opg = Column(Float, nullable=True)  # Osteoprotegerin (pg/mL)
    rankl = Column(Float, nullable=True)  # RANKL (pg/mL)
    notes = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="biomarker_records")


class CBCTFile(Base):
    """CBCT scan image files metadata model."""

    __tablename__ = "cbct_files"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(20), nullable=False)  # DICOM, PNG, JPEG
    file_size = Column(Integer, nullable=False)
    preprocessing_status = Column(String(50), default="processed")  # raw, processed, enhanced
    dimensions = Column(String(50), default="512x512")
    uploaded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="cbct_files")


class Prediction(Base):
    """AI prediction results, risk meters, and Explainable AI (XAI) factors."""

    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    cbct_file_id = Column(Integer, ForeignKey("cbct_files.id"), nullable=True)
    clinical_data_id = Column(Integer, ForeignKey("clinical_data.id"), nullable=True)
    biomarker_id = Column(Integer, ForeignKey("biomarkers.id"), nullable=True)

    success_probability = Column(Float, nullable=False)  # 0.0 - 100.0%
    risk_level = Column(String(20), nullable=False)  # Low, Medium, High
    confidence_score = Column(Float, nullable=False)  # 0.0 - 100.0%
    predicted_bone_regeneration_mm = Column(Float, nullable=False)  # e.g., 3.5 mm
    healing_score = Column(Float, nullable=False)  # 0 - 100 score
    treatment_recommendation = Column(Text, nullable=False)
    feature_contributions_json = Column(JSON, nullable=True)  # SHAP factor impact breakdown
    model_badge = Column(String(100), default="RegeneraTrack Hybrid Fusion Engine v2.5")
    predicted_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="predictions")


class Report(Base):
    """Generated medical PDF reports model."""

    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    prediction_id = Column(Integer, ForeignKey("predictions.id"), nullable=False)
    report_code = Column(String(50), unique=True, nullable=False)
    doctor_notes = Column(Text, nullable=True)
    pdf_path = Column(String(500), nullable=True)
    generated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="reports")


class AuditLog(Base):
    """Security audit log model tracking all user activities."""

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, nullable=True)
    user_email = Column(String(255), nullable=True)
    action = Column(String(100), nullable=False)  # CREATE, READ, UPDATE, DELETE, LOGIN
    resource = Column(String(255), nullable=False)  # Endpoint / Table name
    ip_address = Column(String(50), nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Setting(Base):
    """Application and hospital system configuration model."""

    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    hospital_name = Column(String(255), default="RegeneraTrack Dental Medical Center")
    hospital_logo_url = Column(String(500), nullable=True)
    ai_risk_threshold = Column(Float, default=70.0)  # Threshold for Low Risk classification
    notification_enabled = Column(Boolean, default=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
