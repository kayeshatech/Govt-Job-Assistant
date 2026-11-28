from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.core.config import settings

# Handle SQLite vs PostgreSQL arguments (connect_args only for sqlite)
is_sqlite = settings.DATABASE_URL.startswith("sqlite")
engine_kwargs = {
    "pool_pre_ping": True,
    "echo": False,
}
if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    # Recycle pooled connections before Supabase/Render idle timeouts drop them
    engine_kwargs["pool_recycle"] = 1800
    engine_kwargs["pool_size"] = 5
    engine_kwargs["max_overflow"] = 10

engine = create_engine(settings.DATABASE_URL, **engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def get_db() -> Generator:
    """Dependency for obtaining a thread-safe database session with automatic cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
