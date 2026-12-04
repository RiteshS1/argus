"""Central application settings.

Every tunable value lives here, so there are no magic strings scattered across
modules (DRY). pydantic-settings reads overrides from environment variables
prefixed with ``ARGUS_`` (e.g. ``ARGUS_API_PREFIX=/v1``) or from a ``.env``
file. This lets the same code run locally, in Docker and on Hugging Face Spaces
with different config and no code changes.
"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/config.py → parents[2] is the repo root (argus/).
REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Typed configuration; each field can be overridden by an env var."""

    model_config = SettingsConfigDict(env_prefix="ARGUS_", env_file=".env", extra="ignore")

    app_name: str = "Argus"
    version: str = "0.1.0"
    # All API routes live under one prefix so the frontend can proxy `/api`
    # in dev, and the same server can serve the built React app at `/` in prod.
    api_prefix: str = "/api"

    # ── Filesystem layout ────────────────────────────────────────────────
    # data/   = datasets, synthetic images, uploads, SQLite DB (gitignored)
    # models/ = model weights (downloaded or trained)
    data_dir: Path = REPO_ROOT / "data"
    models_dir: Path = REPO_ROOT / "models"
    # Meta-model files (seed CSVs + every trained version). Separate from
    # models_dir so tests or a persistent volume can redirect it.
    meta_dir: Path = REPO_ROOT / "models" / "meta"
    demo_dir: Path = REPO_ROOT / "backend" / "assets" / "demo"
    # Built React app (`npm run build`). When it exists, FastAPI serves it at `/`.
    frontend_dir: Path = REPO_ROOT / "frontend" / "dist"

    # Empty → a SQLite file in data_dir. Set e.g.
    # ARGUS_DATABASE_URL=postgresql+psycopg://argus:argus@db:5432/argus for Postgres.
    database_url: str = ""

    # ── Batch processing & review ────────────────────────────────────────
    max_batch_files: int = 100
    max_file_mb: float = 15.0
    # Share of *unflagged* images sent to review anyway. Without this audit
    # sample, missed cases (false negatives) are invisible and recall can't
    # be measured.
    audit_fraction: float = 0.10

    # ── Cross-origin access ──────────────────────────────────────────────
    # Comma-separated origins allowed to call the API from a browser, e.g.
    # ARGUS_CORS_ORIGINS=https://argusproject.vercel.app when the frontend is
    # hosted separately (Vercel). Empty → same-origin only (Docker, dev proxy).
    cors_origins: str = ""
    # Where the frontend lives when it's hosted separately. When set, non-API
    # paths on this server redirect there, so there's one public site.
    # Empty → this server serves the built React app itself (Docker, local).
    frontend_url: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def uploads_dir(self) -> Path:
        """Where uploaded batch images are stored, one sub-folder per batch."""
        return self.data_dir / "uploads"

    @property
    def db_url(self) -> str:
        return self.database_url or f"sqlite:///{self.data_dir / 'argus.db'}"


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    ``lru_cache`` makes this a cheap singleton: the env is parsed once. It's
    used as a FastAPI dependency, so tests can override it if needed.
    """
    return Settings()
