"""
RegeneraTrack AI - Backend Configuration

Loads environment variables and provides app-wide configuration settings.
"""

import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()


import os
import secrets

_DEFAULT_DEV_ORIGINS = (
    "http://localhost:5173,"
    "http://127.0.0.1:5173,"
    "http://localhost:3000,"
    "http://localhost,"
    "https://localhost,"
    "http://10.0.2.2,"
    "http://10.0.2.2:8000,"
    "capacitor://localhost,"
    "https://rsivathanojreddy.github.io"
)


def _load_secret_key() -> str:
    env_key = os.getenv("SECRET_KEY", "").strip()
    if env_key and len(env_key) >= 32 and not env_key.startswith(("dev-secret", "enterprise-super-secret", "changeme")):
        return env_key
    if os.getenv("ENVIRONMENT", "development").lower() == "production":
        raise RuntimeError(
            "SECRET_KEY environment variable must be set to a secure >=32 char random value in production."
        )
    # Process-local random secret avoids hardcoded credentials in local/CI environments
    return secrets.token_urlsafe(32)


def _resolve_database_url() -> str:
    raw_url = (os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL") or "sqlite:///./regeneratrack.db").strip()
    if raw_url.startswith("postgres://"):
        raw_url = "postgresql+psycopg://" + raw_url[len("postgres://"):]
    elif raw_url.startswith("postgresql://"):
        raw_url = "postgresql+psycopg://" + raw_url[len("postgresql://"):]
    return raw_url


class Settings:
    """Application configuration settings loaded from environment variables."""

    # Application
    APP_NAME: str = "RegeneraTrack AI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "False").lower() == "true"

    # Database (Supabase PostgreSQL via SUPABASE_DB_URL / DATABASE_URL, SQLite fallback for local tests)
    DATABASE_URL: str = _resolve_database_url()
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

    # Authentication
    SECRET_KEY: str = _load_secret_key()
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
    )
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")

    # CORS
    CORS_ORIGINS: list = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", _DEFAULT_DEV_ORIGINS).split(",")
        if origin.strip()
    ]

    # File Upload
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "./uploads")
    MAX_UPLOAD_SIZE: int = int(
        os.getenv("MAX_UPLOAD_SIZE", str(50 * 1024 * 1024))
    )  # 50MB default


# Singleton settings instance
settings = Settings()
