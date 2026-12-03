"""Central application settings.

Every tunable value lives here, so there are no magic strings scattered across
modules (DRY). pydantic-settings reads overrides from environment variables
prefixed with ``ARGUS_`` (e.g. ``ARGUS_API_PREFIX=/v1``) or from a ``.env``
file. This lets the same code run locally, in Docker and on Hugging Face Spaces
with different config and no code changes.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed configuration; each field can be overridden by an env var."""

    model_config = SettingsConfigDict(env_prefix="ARGUS_", env_file=".env", extra="ignore")

    app_name: str = "Argus"
    version: str = "0.1.0"
    # All API routes live under one prefix so the frontend can proxy `/api`
    # in dev, and the same server can serve the built React app at `/` in prod.
    api_prefix: str = "/api"


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    ``lru_cache`` makes this a cheap singleton: the env is parsed once. It's
    used as a FastAPI dependency, so tests can override it if needed.
    """
    return Settings()
