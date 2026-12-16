"""
RegeneraTrack AI - Biomarker Management Routes

Handles creating and retrieving biomarker laboratory values:
IL-6, IL-1β, TNF-α, MMP-8, CRP, Vitamin D, HbA1c, OPG, RANKL.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database.connection import get_db
from database.models import Biomarker, Patient, User
from models.schemas import BiomarkerCreate, BiomarkerResponse
from utils.security import get_current_user, require_role, verify_patient_access

router = APIRouter()


@router.post("/", response_model=BiomarkerResponse, status_code=status.HTTP_201_CREATED)
def create_biomarker_record(
    biomarker_in: BiomarkerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Record biomarker laboratory profile for a patient.
    """
    patient = db.query(Patient).filter(Patient.id == biomarker_in.patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    verify_patient_access(patient, current_user)

    biomarker = Biomarker(**biomarker_in.model_dump())
    db.add(biomarker)
    db.commit()
    db.refresh(biomarker)
    return biomarker


@router.get("/{patient_id}", response_model=List[BiomarkerResponse])
def get_biomarker_records(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve biomarker historical records for a patient.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    if current_user.role != "researcher":
        verify_patient_access(patient, current_user)

    return (
        db.query(Biomarker)
        .filter(Biomarker.patient_id == patient_id)
        .order_by(Biomarker.recorded_at.desc())
        .all()
    )
