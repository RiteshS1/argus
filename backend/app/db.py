"""Database engine and session handling.

One engine per process (it owns the connection pool). Each request gets a
short-lived `Session` (see `app/deps.py`); the background runner opens its
own sessions, because sessions must never be shared across threads.
"""

from __future__ import annotations

from sqlalchemy import Engine, event
from sqlmodel import SQLModel, create_engine

from app import models  # noqa: F401  (import registers the tables on SQLModel.metadata)


def make_engine(url: str) -> Engine:
    """Create the engine, with SQLite-specific settings when needed."""
    is_sqlite = url.startswith("sqlite")
    # SQLite connections are bound to their creating thread by default; our
    # runner thread needs them too, and the pool keeps each one single-user.
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine = create_engine(url, connect_args=connect_args)

    if is_sqlite:

        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_conn, _record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")  # SQLite ignores FKs unless asked
            cursor.execute("PRAGMA journal_mode=WAL")  # readers don't block the writer
            cursor.close()

    return engine


def init_db(engine: Engine) -> None:
    """Create any missing tables (a real project would add Alembic migrations)."""
    SQLModel.metadata.create_all(engine)
