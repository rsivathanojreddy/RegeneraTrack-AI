"""
RegeneraTrack AI - Database Connection

Configures SQLAlchemy engine and session for database operations.
Supports Supabase PostgreSQL (via SUPABASE_DB_URL / DATABASE_URL) and SQLite fallback for local dev.
"""

import os
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from config import settings

connect_args = {}
engine_kwargs = {
    "pool_size": 50 if settings.DATABASE_URL.startswith("sqlite") else 20,
    "max_overflow": 100 if settings.DATABASE_URL.startswith("sqlite") else 30,
    "pool_timeout": 30,
    "pool_pre_ping": True,
    "pool_recycle": 300,
}

if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
    connect_args["timeout"] = 30
else:
    # Supabase PostgreSQL SSL & PgBouncer Transaction Pooler compatibility
    if ("supabase." in settings.DATABASE_URL or "pooler.supabase.com" in settings.DATABASE_URL) and "sslmode=" not in settings.DATABASE_URL:
        connect_args["sslmode"] = "require"
    if ":6543/" in settings.DATABASE_URL or "pooler.supabase.com" in settings.DATABASE_URL:
        connect_args["prepare_threshold"] = None

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args, **engine_kwargs)

if settings.DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA synchronous=NORMAL;")
        cursor.execute("PRAGMA busy_timeout=30000;")
        cursor.close()

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""

    pass


def get_db():
    """
    Dependency that provides a database session.

    Yields a database session and ensures it is closed after use.
    Use as a FastAPI dependency: db: Session = Depends(get_db)
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Initialize the database by creating all tables and applying lightweight migrations.
    Demo seeding runs only when explicitly opted in via DEBUG=True and SEED_DEMO_DATA=true.
    """
    import database.models  # noqa: F401 - ensure all ORM tables are registered before create_all
    Base.metadata.create_all(bind=engine)
    try:
        inspector = inspect(engine)
        if "patients" in inspector.get_table_names():
            cols = {c["name"] for c in inspector.get_columns("patients")}
            if "owner_id" not in cols:
                with engine.begin() as conn:
                    if settings.DATABASE_URL.startswith("sqlite"):
                        conn.execute(text("ALTER TABLE patients ADD COLUMN owner_id INTEGER"))
                    else:
                        conn.execute(text("ALTER TABLE patients ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id)"))
    except Exception as e:
        print(f"[INIT] Schema migration notice: {e}")

    if not (settings.DEBUG and os.getenv("SEED_DEMO_DATA", "false").lower() == "true"):
        return

    try:
        import secrets
        from database.models import User
        from utils.security import hash_password

        db = SessionLocal()
        demo_accounts = [
            ("dr.smith@regeneratrack.ai", os.getenv("DEMO_DOCTOR_PASSWORD") or secrets.token_urlsafe(16), "Dr. Jane Smith", "doctor"),
            ("admin@regeneratrack.ai", os.getenv("DEMO_ADMIN_PASSWORD") or secrets.token_urlsafe(16), "System Administrator", "admin"),
            ("researcher@regeneratrack.ai", os.getenv("DEMO_RESEARCHER_PASSWORD") or secrets.token_urlsafe(16), "Dr. Alan Grant", "researcher"),
        ]
        for email, pwd, name, role in demo_accounts:
            if not db.query(User).filter(User.email == email).first():
                u = User(
                    email=email,
                    hashed_password=hash_password(pwd),
                    full_name=name,
                    role=role,
                    is_active=True,
                )
                db.add(u)
        db.commit()
        db.close()
    except Exception as e:
        print(f"[INIT] Demo seeding notice: {e}")

