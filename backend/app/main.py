"""FastAPI application entry point.

`create_app()` is an *application factory*: it builds a fresh app on every
call instead of relying on a global created at import time, so tests can
spin up isolated apps.

The **lifespan** runs once at startup (before the first request) and once at
shutdown. Slow work happens there: connecting the DB, loading every ML model
(~3 s), and starting the background runner, never per request.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.api import batches, images, meta
from app.config import Settings, get_settings
from app.db import init_db, make_engine
from app.events import EventBus
from app.meta.service import MetaService
from app.pipeline.registry import CheckRegistry
from app.runner import BatchRunner


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)

    engine = make_engine(settings.db_url)
    init_db(engine)
    registry = CheckRegistry.load(settings)
    meta_service = MetaService(engine, settings)
    meta_service.bootstrap()
    bus = EventBus()
    runner = BatchRunner(engine, settings, registry, meta_service, bus)

    app.state.engine, app.state.meta, app.state.bus, app.state.runner = (
        engine,
        meta_service,
        bus,
        runner,
    )
    yield  # ← the app serves requests while suspended here
    runner.shutdown()
    registry.close()
    engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = settings or get_settings()
    app = FastAPI(title=settings.app_name, version=settings.version, lifespan=lifespan)
    app.state.settings = settings

    if settings.cors_origin_list:
        # Lets a separately hosted frontend (Vercel) call this API. No cookies
        # or auth are used, so credentials stay off.
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origin_list,
            allow_methods=["GET", "POST", "PUT"],
            allow_headers=["Content-Type"],
        )

    api = APIRouter(prefix=settings.api_prefix)

    @api.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        """Liveness probe used by Docker/HF Spaces and the frontend."""
        return {"status": "ok", "version": settings.version}

    for module in (batches, images, meta):
        api.include_router(module.router)
    app.include_router(api)

    mount_frontend(app, settings)
    return app


def mount_frontend(app: FastAPI, settings: Settings) -> None:
    """Serve the built React app (production). Unknown paths return index.html,
    so client-side routes like /review/3 survive a browser refresh (SPA fallback).
    If the frontend is hosted elsewhere, send visitors there instead."""
    if settings.frontend_url:
        redirect_to_frontend(app, settings)
        return

    dist = settings.frontend_dir
    if not (dist / "index.html").exists():
        return  # dev mode: Vite serves the frontend instead

    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    api_root = settings.api_prefix.strip("/")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        if path.split("/")[0] == api_root:
            raise HTTPException(404, "Unknown API route")  # don't mask API typos with HTML
        candidate = (dist / path).resolve()
        # Serve real files (favicon etc.), but never anything outside dist/.
        if candidate.is_file() and candidate.is_relative_to(dist.resolve()):
            return FileResponse(candidate)
        return FileResponse(dist / "index.html")


def redirect_to_frontend(app: FastAPI, settings: Settings) -> None:
    """Every non-API path goes to the same path on the hosted frontend (Vercel),
    so the Cloud Run URLs never show a second, slow-to-wake copy of the site."""
    base = settings.frontend_url.rstrip("/")
    api_root = settings.api_prefix.strip("/")

    @app.get("/{path:path}", include_in_schema=False)
    def to_frontend(path: str) -> RedirectResponse:
        if path.split("/")[0] == api_root:
            raise HTTPException(404, "Unknown API route")
        return RedirectResponse(f"{base}/{path}")  # 307: temporary, never cached for good


# Module-level instance that `fastapi dev app/main.py` and uvicorn discover.
app = create_app()
