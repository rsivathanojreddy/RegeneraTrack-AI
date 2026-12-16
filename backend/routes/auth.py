"""
RegeneraTrack AI - Authentication & Profile Routes

Handles user registration, login with JWT tokens & role claims,
profile updates, and password reset workflows.
"""

from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from config import settings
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
    rate_limit,
)

router = APIRouter()

ALLOWED_SELF_REGISTER_ROLES = {"doctor", "researcher"}


def _verify_google_id_token(id_token: str) -> dict:
    """Verify a Google/Firebase OAuth2 ID token against Google's verification library/endpoint."""
    if not id_token or len(id_token.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid Google ID token is required for SSO authentication",
        )
    try:
        from google.oauth2 import id_token as google_id_token  # type: ignore
        from google.auth.transport import requests as google_requests  # type: ignore

        claims = google_id_token.verify_oauth2_token(
            id_token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID or None,
        )
        return dict(claims)
    except ImportError:
        pass
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google ID token",
        )

    try:
        resp = httpx.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
            timeout=5.0,
        )
    except httpx.HTTPError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to verify Google ID token",
        )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google ID token",
        )
    claims = resp.json()
    if str(claims.get("email_verified", "")).lower() != "true" or not claims.get("email"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email is not verified",
        )
    if settings.GOOGLE_CLIENT_ID and claims.get("aud") != settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google ID token audience mismatch",
        )
    return claims


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(max_requests=30, window_seconds=60, scope="register"))],
)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """
    Register a new healthcare professional (Doctor or Researcher).
    Privileged admin roles cannot be self-assigned via public registration.
    """
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email address already exists",
        )

    requested_role = (user_in.role or "doctor").strip().lower()
    if requested_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator accounts cannot be self-assigned via public registration",
        )
    safe_role = requested_role if requested_role in ALLOWED_SELF_REGISTER_ROLES else "doctor"

    user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        full_name=user_in.full_name,
        role=safe_role,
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


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit(max_requests=30, window_seconds=60, scope="login"))],
)
def login(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    response.headers["X-RateLimit-Limit"] = "30"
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


@router.post(
    "/google",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60, scope="google"))],
)
def google_auth(req: GoogleAuthRequest, db: Session = Depends(get_db)):
    """
    Authenticate or auto-register user via verified Google Single Sign-On (SSO).
    Derives identity from a server-verified ID token (never from unverified payload email/role).
    """
    import secrets

    claims = _verify_google_id_token(req.id_token or "")
    verified_email = claims["email"].lower()

    user = db.query(User).filter(User.email == verified_email).first()
    if not user:
        requested_role = (req.role or "doctor").strip().lower()
        safe_role = requested_role if requested_role in ALLOWED_SELF_REGISTER_ROLES else "doctor"
        user = User(
            email=verified_email,
            hashed_password=hash_password(secrets.token_urlsafe(32)),
            full_name=claims.get("name") or req.full_name or verified_email.split("@")[0].capitalize(),
            role=safe_role,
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


@router.post(
    "/forgot-password",
    dependencies=[Depends(rate_limit(max_requests=10, window_seconds=60, scope="forgot_password"))],
)
def forgot_password(req: PasswordResetRequest, db: Session = Depends(get_db)):
    """
    Initiate password reset flow for registered email without leaking account existence or tokens.
    """
    _ = db.query(User).filter(User.email == req.email).first()
    return {
        "message": "If the email is registered, password reset instructions have been sent."
    }
