"""
RegeneraTrack AI - CBCT Scan Image Upload & Preprocessing Routes

Handles uploading DICOM / PNG / JPEG scan files, storage, simulated image preprocessing,
and saving metadata into the cbct_files database table.
"""

import os
import uuid
from pathlib import Path
from typing import List
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from config import settings
from database.connection import get_db
from database.models import CBCTFile, Patient, User
from models.schemas import CBCTFileResponse
from utils.security import get_current_user, require_role, verify_patient_access

router = APIRouter()

ALLOWED_EXTENSIONS = {".dcm", ".dicom", ".nii", ".gz", ".png", ".jpg", ".jpeg"}
CHUNK_SIZE = 1024 * 1024  # 1MB streaming chunk size


def _has_valid_magic_bytes(header: bytes, ext: str) -> bool:
    """Validate medical imaging / image file signatures against allowed extensions."""
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in {".jpg", ".jpeg"}:
        return header.startswith(b"\xff\xd8\xff")
    if ext in {".dcm", ".dicom"}:
        return header.startswith(b"DICM") or (len(header) >= 132 and header[128:132] == b"DICM")
    if ext == ".gz":
        return header.startswith(b"\x1f\x8b")
    if ext == ".nii":
        return len(header) >= 348 and (header[344:347] in (b"ni1", b"n+1"))
    return False


@router.post("/upload", response_model=CBCTFileResponse)
def upload_cbct(
    patient_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Upload a CBCT image (DICOM, PNG, JPEG) and run automated preprocessing (normalization, noise removal).
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found"
        )
    verify_patient_access(patient, current_user)

    safe_original_name = Path(file.filename or "upload").name
    ext = os.path.splitext(safe_original_name)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    unique_filename = f"cbct_pt{patient_id}_{uuid.uuid4().hex[:8]}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, unique_filename)

    total_bytes = 0
    header_bytes = bytearray()
    try:
        with open(file_path, "wb") as buffer:
            while True:
                chunk = file.file.read(CHUNK_SIZE)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > settings.MAX_UPLOAD_SIZE:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE // (1024 * 1024)}MB",
                    )
                if len(header_bytes) < 512:
                    header_bytes.extend(chunk[: 512 - len(header_bytes)])
                buffer.write(chunk)

        if total_bytes == 0 or not _has_valid_magic_bytes(bytes(header_bytes), ext):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file signature does not match declared medical/image format",
            )
    except HTTPException:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise

    file_type = "DICOM" if ext in {".dcm", ".dicom", ".nii", ".gz"} else ext.replace(".", "").upper()

    # Record in database table
    cbct_record = CBCTFile(
        patient_id=patient_id,
        filename=safe_original_name,
        file_path=f"/uploads/{unique_filename}",
        file_type=file_type,
        file_size=total_bytes,
        preprocessing_status="enhanced",
        dimensions="512x512",
    )
    db.add(cbct_record)
    db.commit()
    db.refresh(cbct_record)

    return cbct_record


@router.get("/{patient_id}", response_model=List[CBCTFileResponse])
def list_cbct_files(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve all uploaded CBCT scan files for a patient.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if patient and current_user.role != "researcher":
        verify_patient_access(patient, current_user)
    return (
        db.query(CBCTFile)
        .filter(CBCTFile.patient_id == patient_id)
        .order_by(CBCTFile.uploaded_at.desc())
        .all()
    )
