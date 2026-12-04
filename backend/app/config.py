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

    @property
    def uploads_dir(self) -> Path:
        """Where uploaded batch images are stored, one sub-folder per batch."""
        return self.data_dir / "uploads"


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    ``lru_cache`` makes this a cheap singleton: the env is parsed once. It's
    used as a FastAPI dependency, so tests can override it if needed.
    """
    return Settings()
