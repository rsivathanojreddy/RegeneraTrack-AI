"""
RegeneraTrack AI - Database Connection

Configures SQLAlchemy engine and session for database operations.
Uses SQLite for development and can be switched to PostgreSQL for production.
"""

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from config import settings

# Create SQLAlchemy engine
# For SQLite, allow multi-threaded access with extended busy timeout and larger pool for concurrency
connect_args = {}
engine_kwargs = {
    "pool_size": 50,
    "max_overflow": 100,
    "pool_timeout": 30,
    "pool_pre_ping": True,
}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
    connect_args["timeout"] = 30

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
    Initialize the database by creating all tables and seeding demo users.
    """
    Base.metadata.create_all(bind=engine)
    try:
        from database.models import User
        from utils.security import hash_password
        db = SessionLocal()
        demo_accounts = [
            ("dr.smith@regeneratrack.ai", "SecurePassword123!", "Dr. Jane Smith", "doctor"),
            ("admin@regeneratrack.ai", "AdminPassword123!", "System Administrator", "admin"),
            ("researcher@regeneratrack.ai", "ResearchPassword123!", "Dr. Alan Grant", "researcher"),
        ]
        for email, pwd, name, role in demo_accounts:
            if not db.query(User).filter(User.email == email).first():
                u = User(
                    email=email,
                    hashed_password=hash_password(pwd),
                    full_name=name,
                    role=role,
                    is_active=True
                )
                db.add(u)
        db.commit()
        db.close()
    except Exception as e:
        print(f"[INIT] Demo seeding notice: {e}")

