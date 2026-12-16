"""
RegeneraTrack AI - FastAPI Enterprise Application Entry Point

Main application module initializing FastAPI, lifespan table creation,
CORS middleware, static upload hosting, and all enterprise route routers.
"""

import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config import settings
from database.connection import init_db
from database.models import User
from utils.security import get_current_user
from routes import auth, patients, clinical, cbct, biomarkers, predictions, reports, analytics, settings as app_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan manager executing database schema creation on application startup.
    """
    init_db()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Enterprise AI-powered Periodontal Regeneration Outcome Predictor Platform",
    debug=settings.DEBUG,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan,
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """Inject HTTP security hardening headers and baseline rate-limit metadata."""
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self';",
    )
    response.headers.setdefault(
        "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
    )
    response.headers.setdefault("X-RateLimit-Policy", "60;w=60")
    return response


# CORS configuration: explicit origin allowlist from configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.get("/uploads/{filename}", tags=["CBCT Scans"])
def get_protected_upload(
    filename: str,
    current_user: User = Depends(get_current_user),
):
    """Serve uploaded medical imaging files only to authenticated users with path traversal protection."""
    safe_name = Path(filename).name
    upload_root = Path(settings.UPLOAD_DIR).resolve()
    target = (upload_root / safe_name).resolve()
    if target.parent != upload_root or not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Uploaded scan file not found"
        )
    return FileResponse(path=str(target), filename=safe_name)

# Register Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(patients.router, prefix="/api/patients", tags=["Patients"])
app.include_router(clinical.router, prefix="/api/clinical-data", tags=["Clinical Parameters"])
app.include_router(cbct.router, prefix="/api/cbct", tags=["CBCT Scans"])
app.include_router(biomarkers.router, prefix="/api/biomarkers", tags=["Biomarkers"])
app.include_router(predictions.router, prefix="/api/predictions", tags=["AI Prediction Engine"])
app.include_router(reports.router, prefix="/api/reports", tags=["Medical Reports"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics & CSV Export"])
app.include_router(app_settings.router, prefix="/api/settings", tags=["Settings & Audit Logs"])

@app.get("/api/health", tags=["Health Check"])
@app.get("/health", tags=["Health Check"])
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "application": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": "enterprise",
    }


# Serve frontend build if dist folder exists
frontend_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "../frontend/dist"))
if not os.path.exists(frontend_dist):
    frontend_dist = os.path.abspath("./frontend-dist")

if os.path.exists(frontend_dist):
    assets_dir = os.path.join(frontend_dist, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if (
            full_path.startswith("api/")
            or full_path.startswith("uploads/")
            or full_path in ("docs", "redoc", "openapi.json")
        ):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
        dist_root = Path(frontend_dist).resolve()
        candidate = (dist_root / full_path).resolve()
        if str(candidate).startswith(str(dist_root)) and candidate.is_file():
            return FileResponse(str(candidate))
        index_file = dist_root / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

