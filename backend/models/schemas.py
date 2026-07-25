"""
RegeneraTrack AI - Enterprise Pydantic Schemas

Validates request/response models across all entities:
- Authentication & User Management (with RBAC roles)
- Patient Management (Extended fields: smoking, diabetes, BP, consent)
- Clinical Parameters (pocket depth, CAL, BOP, mobility, furcation)
- Biomarkers (IL-6, IL-1β, TNF-α, MMP-8, CRP, Vit D, HbA1c, OPG, RANKL)
- CBCT Metadata & Files
- Predictions (XAI feature breakdown, bone gain mm, healing score)
- PDF Medical Reports
- Audit Logs & System Settings
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


# ──────────────────────────────────────────────
# Auth & User Schemas
# ──────────────────────────────────────────────


class UserCreate(BaseModel):
    email: EmailStr = Field(..., description="User email address")
    password: str = Field(..., min_length=6, description="User password")
    full_name: str = Field(..., description="User's full name")
    role: str = Field(default="doctor", description="User role: doctor, admin, researcher")


class UserLogin(BaseModel):
    username: str = Field(..., description="User email address")
    password: str = Field(..., description="User password")
    remember_me: bool = Field(default=False)


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    last_login: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str


class GoogleAuthRequest(BaseModel):
    email: EmailStr
    full_name: str
    id_token: Optional[str] = None
    role: Optional[str] = "doctor"


class PasswordResetRequest(BaseModel):
    email: EmailStr


# ──────────────────────────────────────────────
# Patient Schemas
# ──────────────────────────────────────────────


class PatientCreate(BaseModel):
    patient_id: Optional[str] = Field(None, description="Auto-generated if empty")
    full_name: str = Field(..., min_length=2, description="Patient's full name")
    age: int = Field(..., ge=0, le=120)
    gender: str = Field(..., description="Male, Female, Other")
    date_of_birth: str = Field(..., description="YYYY-MM-DD")
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    medical_history: Optional[str] = None
    smoking_status: Optional[str] = Field(default="non_smoker")
    diabetes_status: Optional[str] = Field(default="none")
    blood_pressure: Optional[str] = Field(default="120/80")
    medications: Optional[str] = None
    consent_given: bool = Field(default=True)


class PatientResponse(BaseModel):
    id: int
    patient_id: str
    full_name: str
    age: int
    gender: str
    date_of_birth: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    medical_history: Optional[str] = None
    smoking_status: Optional[str] = "non_smoker"
    diabetes_status: Optional[str] = "none"
    blood_pressure: Optional[str] = "120/80"
    medications: Optional[str] = None
    consent_given: bool = True
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Clinical Data Schemas
# ──────────────────────────────────────────────


class ClinicalDataCreate(BaseModel):
    patient_id: int
    pocket_depth: Optional[float] = Field(None, description="Pocket depth (mm)")
    clinical_attachment_loss: Optional[float] = Field(None, description="CAL (mm)")
    bleeding_on_probing: Optional[bool] = False
    plaque_index: Optional[float] = Field(None, description="0-3 scale")
    bone_loss_percentage: Optional[float] = Field(None, description="% bone loss")
    tooth_mobility: Optional[int] = Field(0, ge=0, le=3)
    furcation_involvement: Optional[int] = Field(0, ge=0, le=3)
    tooth_number: Optional[str] = "14"
    notes: Optional[str] = None


class ClinicalDataResponse(BaseModel):
    id: int
    patient_id: int
    pocket_depth: Optional[float] = None
    clinical_attachment_loss: Optional[float] = None
    bleeding_on_probing: Optional[bool] = False
    plaque_index: Optional[float] = None
    bone_loss_percentage: Optional[float] = None
    tooth_mobility: Optional[int] = 0
    furcation_involvement: Optional[int] = 0
    tooth_number: Optional[str] = None
    notes: Optional[str] = None
    recorded_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Biomarker Schemas
# ──────────────────────────────────────────────


class BiomarkerCreate(BaseModel):
    patient_id: int
    il_6: Optional[float] = Field(None, description="IL-6 (pg/mL)")
    il_1beta: Optional[float] = Field(None, description="IL-1β (pg/mL)")
    tnf_alpha: Optional[float] = Field(None, description="TNF-α (pg/mL)")
    mmp_8: Optional[float] = Field(None, description="MMP-8 (ng/mL)")
    crp: Optional[float] = Field(None, description="CRP (mg/L)")
    vitamin_d: Optional[float] = Field(None, description="Vitamin D (ng/mL)")
    hba1c: Optional[float] = Field(None, description="HbA1c (%)")
    opg: Optional[float] = Field(None, description="OPG (pg/mL)")
    rankl: Optional[float] = Field(None, description="RANKL (pg/mL)")
    notes: Optional[str] = None


class BiomarkerResponse(BaseModel):
    id: int
    patient_id: int
    il_6: Optional[float] = None
    il_1beta: Optional[float] = None
    tnf_alpha: Optional[float] = None
    mmp_8: Optional[float] = None
    crp: Optional[float] = None
    vitamin_d: Optional[float] = None
    hba1c: Optional[float] = None
    opg: Optional[float] = None
    rankl: Optional[float] = None
    notes: Optional[str] = None
    recorded_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# CBCT File Schemas
# ──────────────────────────────────────────────


class CBCTFileResponse(BaseModel):
    id: int
    patient_id: int
    filename: str
    file_path: str
    file_type: str
    file_size: int
    preprocessing_status: str
    dimensions: str
    uploaded_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# AI Prediction & XAI Schemas
# ──────────────────────────────────────────────


class FeatureContribution(BaseModel):
    feature: str
    impact: str  # e.g., "+8.5%" or "-12.0%"
    direction: str  # "positive" or "negative"
    category: str  # "Clinical", "Biomarker", "CBCT", "Systemic"


class PredictionRequest(BaseModel):
    patient_id: int
    cbct_file_id: Optional[int] = None
    clinical_data_id: Optional[int] = None
    biomarker_id: Optional[int] = None


class PredictionResponse(BaseModel):
    id: int
    patient_id: int
    cbct_file_id: Optional[int] = None
    clinical_data_id: Optional[int] = None
    biomarker_id: Optional[int] = None
    success_probability: float
    risk_level: str
    confidence_score: float
    predicted_bone_regeneration_mm: float
    healing_score: float
    treatment_recommendation: str
    feature_contributions_json: Optional[List[Dict[str, Any]]] = None
    model_badge: str
    predicted_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Report Schemas
# ──────────────────────────────────────────────


class ReportCreate(BaseModel):
    patient_id: int
    prediction_id: int
    doctor_notes: Optional[str] = None


class ReportResponse(BaseModel):
    id: int
    patient_id: int
    prediction_id: int
    report_code: str
    doctor_notes: Optional[str] = None
    pdf_path: Optional[str] = None
    generated_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Audit Log & Settings Schemas
# ──────────────────────────────────────────────


class AuditLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_email: Optional[str] = None
    action: str
    resource: str
    ip_address: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True


class SettingsUpdate(BaseModel):
    hospital_name: Optional[str] = None
    hospital_logo_url: Optional[str] = None
    ai_risk_threshold: Optional[float] = None
    notification_enabled: Optional[bool] = None


class SettingsResponse(BaseModel):
    id: int
    hospital_name: str
    hospital_logo_url: Optional[str] = None
    ai_risk_threshold: float
    notification_enabled: bool
    updated_at: datetime

    class Config:
        from_attributes = True
