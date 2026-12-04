"""FastAPI dependencies: how route handlers get their collaborators.

Long-lived services are created once in the lifespan (`app/main.py`) and
stored on `app.state`. These small functions hand them to routes, so
handlers declare *what* they need (`meta: MetaService = Depends(get_meta)`)
without knowing *how* it was built. That's dependency inversion, and it lets
tests swap implementations.
"""

from collections.abc import Iterator

from fastapi import Request
from sqlmodel import Session

from app.config import Settings
from app.events import EventBus
from app.meta.service import MetaService
from app.runner import BatchRunner


def get_session(request: Request) -> Iterator[Session]:
    """One DB session per request, closed automatically afterwards."""
    with Session(request.app.state.engine) as session:
        yield session


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


def get_meta(request: Request) -> MetaService:
    return request.app.state.meta


def get_runner(request: Request) -> BatchRunner:
    return request.app.state.runner


def get_bus(request: Request) -> EventBus:
    return request.app.state.bus
