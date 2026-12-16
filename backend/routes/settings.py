"""
RegeneraTrack AI - System Settings & Audit Log Routes

Manages hospital profile settings, AI risk thresholds, and security audit log history.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database.connection import get_db
from database.models import Setting, AuditLog
from models.schemas import SettingsResponse, SettingsUpdate, AuditLogResponse
from utils.security import get_current_user, require_role

router = APIRouter()


@router.get("/", response_model=SettingsResponse)
def get_settings(
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    """
    Retrieve application settings and hospital information.
    """
    setting = db.query(Setting).first()
    if not setting:
        setting = Setting(
            hospital_name="RegeneraTrack Dental Medical Center",
            ai_risk_threshold=70.0,
            notification_enabled=True,
        )
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.put("/", response_model=SettingsResponse)
def update_settings(
    settings_in: SettingsUpdate,
    db: Session = Depends(get_db),
    _: dict = Depends(require_role(["admin"])),
):
    """
    Update system settings (Admin role required).
    """
    setting = db.query(Setting).first()
    if not setting:
        setting = Setting()
        db.add(setting)

    for field, value in settings_in.model_dump(exclude_unset=True).items():
        setattr(setting, field, value)

    db.commit()
    db.refresh(setting)
    return setting


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    limit: int = 100,
    db: Session = Depends(get_db),
    _: dict = Depends(require_role(["admin"])),
):
    """
    Retrieve security audit logs (Admin role required).
    """
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit).all()
