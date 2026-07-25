"""
RegeneraTrack AI - FastAPI Enterprise Application Entry Point

Main application module initializing FastAPI, lifespan table creation,
CORS middleware, static upload hosting, and all enterprise route routers.
"""

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import settings
from database.connection import init_db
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
    lifespan=lifespan,
)

# CORS configuration: allow all web origins & ports
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from fastapi.responses import FileResponse

# Serve upload files statically
if os.path.exists(settings.UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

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
        if full_path.startswith("api/") or full_path.startswith("uploads/"):
            return None
        file_path = os.path.join(frontend_dist, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        index_file = os.path.join(frontend_dist, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)

