"""FastAPI application entry point.

`create_app()` is an *application factory*: it builds a fresh app on every
call instead of relying on a global created at import time. Tests can then
spin up isolated apps, and later phases have a single place to attach
startup logic (model loading via the lifespan) and routers.
"""

from fastapi import APIRouter, FastAPI

from app.config import get_settings


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(title=settings.app_name, version=settings.version)

    api = APIRouter(prefix=settings.api_prefix)

    @api.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        """Liveness probe used by Docker/HF Spaces and the frontend."""
        return {"status": "ok", "version": settings.version}

    app.include_router(api)
    return app


# Module-level instance that `fastapi dev app/main.py` and uvicorn discover.
app = create_app()
