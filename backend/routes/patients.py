"""
RegeneraTrack AI - Enterprise Patient Management Routes

Handles patient registration with auto-generated IDs, duplicate detection,
demographic & medical risk factor storage, search/filtering, and CRUD operations.
"""

import random
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database.connection import get_db
from database.models import Patient, AuditLog, User
from models.schemas import PatientCreate, PatientResponse
from utils.security import get_current_user, require_role, verify_patient_access

router = APIRouter()


def generate_unique_patient_id(db: Session) -> str:
    """Generate a unique PT-2026-XXXX patient identifier."""
    while True:
        num = random.randint(1000, 9999)
        pid = f"PT-2026-{num}"
        if not db.query(Patient).filter(Patient.patient_id == pid).first():
            return pid


@router.get("/", response_model=List[PatientResponse])
def list_patients(
    search: Optional[str] = Query(None, description="Search by name, email, or patient ID"),
    gender: Optional[str] = Query(None, description="Filter by gender"),
    smoking_status: Optional[str] = Query(None, description="Filter by smoking status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve list of patients with search, filtering, and pagination.
    """
    query = db.query(Patient)
    if current_user.role not in ("admin", "researcher"):
        query = query.filter(
            (Patient.owner_id == current_user.id) | (Patient.owner_id.is_(None))
        )

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (Patient.patient_id.ilike(search_filter))
            | (Patient.full_name.ilike(search_filter))
            | (Patient.email.ilike(search_filter))
        )

    if gender:
        query = query.filter(Patient.gender == gender)

    if smoking_status:
        query = query.filter(Patient.smoking_status == smoking_status)

    return query.order_by(Patient.created_at.desc()).offset(skip).limit(limit).all()


@router.post("/", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    patient_in: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Register a new patient with auto-generated ID, duplicate check, and lifestyle metrics.
    """
    # Check duplicate by email if provided
    if patient_in.email:
        existing_email = db.query(Patient).filter(Patient.email == patient_in.email).first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Patient with email '{patient_in.email}' already exists (ID: {existing_email.patient_id})",
            )

    # Generate patient ID if not explicitly provided
    patient_id = patient_in.patient_id or generate_unique_patient_id(db)

    # Check duplicate patient ID
    existing_pid = db.query(Patient).filter(Patient.patient_id == patient_id).first()
    if existing_pid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Patient ID '{patient_id}' already exists",
        )

    patient = Patient(
        patient_id=patient_id,
        owner_id=current_user.id,
        full_name=patient_in.full_name,
        age=patient_in.age,
        gender=patient_in.gender,
        date_of_birth=patient_in.date_of_birth,
        email=patient_in.email,
        phone=patient_in.phone,
        address=patient_in.address,
        medical_history=patient_in.medical_history,
        smoking_status=patient_in.smoking_status,
        diabetes_status=patient_in.diabetes_status,
        blood_pressure=patient_in.blood_pressure,
        medications=patient_in.medications,
        consent_given=patient_in.consent_given,
    )
    db.add(patient)

    # Audit log
    audit = AuditLog(
        user_id=getattr(current_user, "id", None),
        user_email=getattr(current_user, "email", None),
        action="CREATE_PATIENT",
        resource=f"/api/patients/{patient_id}",
    )
    db.add(audit)

    db.commit()
    db.refresh(patient)
    return patient


@router.get("/{id}", response_model=PatientResponse)
def get_patient(
    id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    """
    Retrieve single patient details by primary key ID.
    """
    patient = db.query(Patient).filter(Patient.id == id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    if current_user.role != "researcher":
        verify_patient_access(patient, current_user)
    return patient


@router.put("/{id}", response_model=PatientResponse)
def update_patient(
    id: int,
    patient_in: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Update patient demographics or medical history.
    """
    patient = db.query(Patient).filter(Patient.id == id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    verify_patient_access(patient, current_user)

    for field, value in patient_in.model_dump(exclude_unset=True).items():
        if field != "patient_id":  # Keep original patient ID
            setattr(patient, field, value)

    # Audit log
    audit = AuditLog(
        user_id=getattr(current_user, "id", None),
        user_email=getattr(current_user, "email", None),
        action="UPDATE_PATIENT",
        resource=f"/api/patients/{patient.patient_id}",
    )
    db.add(audit)

    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Delete a patient record and associated data.
    """
    patient = db.query(Patient).filter(Patient.id == id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    verify_patient_access(patient, current_user)

    pid = patient.patient_id
    db.delete(patient)

    # Audit log
    audit = AuditLog(
        user_id=getattr(current_user, "id", None),
        user_email=getattr(current_user, "email", None),
        action="DELETE_PATIENT",
        resource=f"/api/patients/{pid}",
    )
    db.add(audit)

    db.commit()
    return None
