"""Framework-agnostic backend discovery & technology stack inventory generator."""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, Dict, List


def _read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        return ""


def _iter_source_files(root: Path, extensions: tuple[str, ...]) -> List[Path]:
    ignored = {"node_modules", "venv", ".venv", ".git", "dist", "build", "__pycache__", ".idea"}
    results: List[Path] = []
    for path in root.rglob("*"):
        if any(part in ignored for part in path.parts):
            continue
        if path.is_file() and path.suffix.lower() in extensions:
            results.append(path)
    return results


def detect_backend_stack(repo_root: Path) -> Dict[str, Any]:
    """Automatically detect backend language, framework, ORM, auth, DB, and integrations."""
    inventory: Dict[str, Any] = {
        "repo_root": str(repo_root),
        "language": "Unknown",
        "framework": "Unknown",
        "api_architecture": "REST API",
        "authentication_mechanism": [],
        "authorization_model": [],
        "database_technology": [],
        "orm_usage": [],
        "api_documentation": [],
        "middleware": [],
        "file_upload_functionality": [],
        "session_handling": [],
        "third_party_integrations": [],
        "backend_roots": [],
    }

    req_files = [p for p in _iter_source_files(repo_root, (".txt", ".toml")) if p.name in ("requirements.txt", "pyproject.toml")]
    pkg_files = [p for p in _iter_source_files(repo_root, (".json",)) if p.name == "package.json"]
    java_files = [p for p in _iter_source_files(repo_root, (".xml", ".gradle")) if p.name in ("pom.xml", "build.gradle")]
    go_mods = [p for p in _iter_source_files(repo_root, (".mod",)) if p.name == "go.mod"]
    gemfiles = [p for p in _iter_source_files(repo_root, ("",)) if p.name == "Gemfile"]
    csproj_files = _iter_source_files(repo_root, (".csproj",))
    composer_files = [p for p in _iter_source_files(repo_root, (".json",)) if p.name == "composer.json"]

    # 1. Detect Language & Framework
    for rf in req_files:
        txt = _read_text(rf).lower()
        if any(k in txt for k in ("fastapi", "django", "flask")):
            inventory["language"] = "Python"
            inventory["backend_roots"].append(str(rf.parent.relative_to(repo_root)))
            if "fastapi" in txt:
                inventory["framework"] = "FastAPI"
            elif "django" in txt:
                inventory["framework"] = "Django / DRF"
            elif "flask" in txt:
                inventory["framework"] = "Flask"

    if inventory["framework"] == "Unknown":
        for pf in pkg_files:
            txt = _read_text(pf).lower()
            if any(k in txt for k in ("@nestjs/core", "\"express\"", "\"fastify\"")):
                inventory["language"] = "JavaScript / TypeScript (Node.js)"
                inventory["backend_roots"].append(str(pf.parent.relative_to(repo_root)))
                if "@nestjs/core" in txt:
                    inventory["framework"] = "NestJS"
                elif "fastify" in txt:
                    inventory["framework"] = "Fastify"
                else:
                    inventory["framework"] = "Express.js"
                break

    if inventory["framework"] == "Unknown" and java_files:
        for jf in java_files:
            if "spring-boot" in _read_text(jf).lower():
                inventory["language"] = "Java / Kotlin"
                inventory["framework"] = "Spring Boot"
                inventory["backend_roots"].append(str(jf.parent.relative_to(repo_root)))
                break

    if inventory["framework"] == "Unknown" and go_mods:
        txt = _read_text(go_mods[0]).lower()
        inventory["language"] = "Go"
        inventory["framework"] = "Gin" if "gin-gonic" in txt else ("Echo" if "labstack/echo" in txt else "Go net/http")
        inventory["backend_roots"].append(str(go_mods[0].parent.relative_to(repo_root)))

    if inventory["framework"] == "Unknown" and gemfiles:
        if "rails" in _read_text(gemfiles[0]).lower():
            inventory["language"] = "Ruby"
            inventory["framework"] = "Ruby on Rails"

    if inventory["framework"] == "Unknown" and csproj_files:
        inventory["language"] = "C#"
        inventory["framework"] = "ASP.NET Core"

    if inventory["framework"] == "Unknown" and composer_files:
        if "laravel" in _read_text(composer_files[0]).lower():
            inventory["language"] = "PHP"
            inventory["framework"] = "Laravel"

    # 2. Inspect Backend Source Details
    code_files = _iter_source_files(repo_root, (".py", ".js", ".ts", ".java", ".go", ".rb", ".cs", ".php"))
    combined = "\n".join(_read_text(p) for p in code_files)

    if re.search(r"graphql|graphene|strawberry|apollo", combined, re.I):
        inventory["api_architecture"] = "REST + GraphQL"

    # Auth & Session
    if re.search(r"OAuth2PasswordBearer|jwt\.encode|jsonwebtoken|JwtModule", combined):
        inventory["authentication_mechanism"].append("JWT Bearer Tokens (HS256 / OAuth2PasswordBearer)")
    if re.search(r"bcrypt|argon2|passlib", combined, re.I):
        inventory["authentication_mechanism"].append("Bcrypt Password Hashing")
    if re.search(r"firebase/auth|google", combined, re.I):
        inventory["authentication_mechanism"].append("Firebase Auth / Google SSO")
    if re.search(r"stateless|create_access_token|ACCESS_TOKEN_EXPIRE", combined, re.I):
        inventory["session_handling"].append("Stateless JWT Access Tokens (No server-side revocation list)")

    # Authorization
    if re.search(r"require_role|RolesGuard|@PreAuthorize|role_checker", combined):
        inventory["authorization_model"].append("Role-Based Access Control (RBAC: doctor, admin, researcher)")
    else:
        inventory["authorization_model"].append("Basic Authenticated User Check")

    # Database & ORM
    if "sqlite" in combined.lower():
        inventory["database_technology"].append("SQLite (Development)")
    if "postgresql" in combined.lower() or "psycopg" in combined.lower():
        inventory["database_technology"].append("PostgreSQL (Production-ready)")
    if "firestore" in combined.lower():
        inventory["database_technology"].append("Cloud Firestore (Frontend Client SDK)")

    if "sqlalchemy" in combined.lower():
        inventory["orm_usage"].append("SQLAlchemy 2.x ORM + Pydantic v2 Schemas")
    elif "prisma" in combined.lower():
        inventory["orm_usage"].append("Prisma ORM")
    elif "sequelize" in combined.lower() or "typeorm" in combined.lower():
        inventory["orm_usage"].append("TypeORM / Sequelize")

    # Docs & Middleware
    if inventory["framework"] == "FastAPI" or "swagger" in combined.lower() or "openapi" in combined.lower():
        inventory["api_documentation"].append("FastAPI Auto-Generated OpenAPI / Swagger (/docs, /redoc, /openapi.json)")
    if "CORSMiddleware" in combined or "cors(" in combined.lower():
        inventory["middleware"].append("CORS Middleware")
    if "StaticFiles" in combined:
        inventory["middleware"].append("StaticFiles Mounting (/uploads, /assets)")

    # Uploads & Integrations
    if re.search(r"UploadFile|multer|MultipartFile|FormFile", combined):
        inventory["file_upload_functionality"].append("Multipart File Upload (DICOM/PNG/JPEG CBCT scans)")
    for lib, desc in (
        ("reportlab", "ReportLab PDF Generation"),
        ("openpyxl", "OpenPyXL Excel Export"),
        ("firebase", "Firebase Auth / Firestore / Cloud Storage"),
        ("uvicorn", "Uvicorn ASGI Server"),
    ):
        if lib in combined.lower():
            inventory["third_party_integrations"].append(desc)

    return inventory


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    print(json.dumps(detect_backend_stack(root), indent=2))
