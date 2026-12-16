"""
RegeneraTrack AI - Clinical Parameter Routes

Handles recording and retrieving clinical periodontal measurements.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database.connection import get_db
from database.models import ClinicalData, Patient, User
from models.schemas import ClinicalDataCreate, ClinicalDataResponse
from utils.security import get_current_user, require_role, verify_patient_access

router = APIRouter()


@router.post("/", response_model=ClinicalDataResponse, status_code=status.HTTP_201_CREATED)
def create_clinical_record(
    clinical_in: ClinicalDataCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Record clinical parameters (Pocket Depth, CAL, BOP, Plaque Index, Mobility, Furcation).
    """
    patient = db.query(Patient).filter(Patient.id == clinical_in.patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    verify_patient_access(patient, current_user)

    clinical = ClinicalData(**clinical_in.model_dump())
    db.add(clinical)
    db.commit()
    db.refresh(clinical)
    return clinical


@router.get("/{patient_id}", response_model=List[ClinicalDataResponse])
def get_clinical_records(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve clinical parameter examination history for a patient.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    if current_user.role != "researcher":
        verify_patient_access(patient, current_user)

    return (
        db.query(ClinicalData)
        .filter(ClinicalData.patient_id == patient_id)
        .order_by(ClinicalData.recorded_at.desc())
        .all()
    )
