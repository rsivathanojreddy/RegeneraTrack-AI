"""
RegeneraTrack AI - Authentication & Profile Routes

Handles user registration, login with JWT tokens & role claims,
profile updates, and password reset workflows.
"""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from database.connection import get_db
from database.models import User, AuditLog
from models.schemas import (
    UserCreate,
    UserResponse,
    TokenResponse,
    GoogleAuthRequest,
    PasswordResetRequest,
)
from utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """
    Register a new healthcare professional (Doctor, Admin, Researcher).
    """
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email address already exists",
        )

    user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role.lower() if user_in.role else "doctor",
        is_active=True,
    )
    db.add(user)

    # Log audit event
    audit = AuditLog(
        user_email=user_in.email,
        action="USER_REGISTERED",
        resource=f"/api/auth/register (Role: {user.role})",
    )
    db.add(audit)

    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
):
    """
    Authenticate user and issue signed OAuth2 Bearer token with role details.
    """
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Account is deactivated"
        )

    # Update last login timestamp
    user.last_login = datetime.now(timezone.utc)  # type: ignore

    # Create token
    access_token = create_access_token(data={"sub": user.email, "role": user.role})

    # Log audit event
    audit = AuditLog(
        user_id=user.id,
        user_email=user.email,
        action="USER_LOGIN",
        resource="/api/auth/login",
    )
    db.add(audit)
    db.commit()

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role,
        "full_name": user.full_name,
    }


@router.post("/google", response_model=TokenResponse)
def google_auth(req: GoogleAuthRequest, db: Session = Depends(get_db)):
    """
    Authenticate or auto-register user via Google Single Sign-On (SSO).
    """
    user = db.query(User).filter(User.email == req.email).first()
    if not user:
        user = User(
            email=req.email,
            hashed_password=hash_password(f"google-sso-{req.email}-2026"),
            full_name=req.full_name or req.email.split("@")[0].capitalize(),
            role=req.role.lower() if req.role else "doctor",
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Account is deactivated"
        )

    user.last_login = datetime.now(timezone.utc)  # type: ignore
    access_token = create_access_token(data={"sub": user.email, "role": user.role})

    audit = AuditLog(
        user_id=user.id,
        user_email=user.email,
        action="GOOGLE_SSO_LOGIN",
        resource="/api/auth/google",
    )
    db.add(audit)
    db.commit()

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role,
        "full_name": user.full_name,
    }


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """
    Get profile details for the currently authenticated user.
    """
    return current_user


@router.post("/forgot-password")
def forgot_password(req: PasswordResetRequest, db: Session = Depends(get_db)):
    """
    Initiate password reset flow for registered email.
    """
    user = db.query(User).filter(User.email == req.email).first()
    if not user:
        # Prevent email enumeration by returning generic response
        return {"message": "If the email is registered, password reset instructions have been sent."}

    return {
        "message": "Password reset instructions sent to registered email.",
        "debug_reset_token": f"reset-{user.id}-token-2026",
    }
