"""Database tables (SQLModel = SQLAlchemy table + Pydantic model in one class).

    batch 1──* image 1──* feature      (long format: one row per feature value)
                    1──* detection     (boxes to draw)
                    1──0..1 review     (the human verdict)
    model_version                       (every trained meta-model, one active per profile)

Lists such as `reasons` are stored in a JSON column, which works on both
SQLite and PostgreSQL. Indexes go on the columns we filter or join by.

Enum columns use `sa_type=String`. SQLAlchemy's default Enum type stores
the member *name* ('PORTRAIT'), but our raw SQL (the feature pivot, the
threshold update) filters on the *value* ('portrait'). Storing the value as
plain text keeps ORM and raw SQL consistent, and the DB human-readable.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import JSON, Column, String, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.domain import BatchStatus, Decision, Profile


def utcnow() -> datetime:
    return datetime.now(UTC)


class Batch(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    profile: Profile = Field(sa_type=String, index=True)
    status: BatchStatus = Field(default=BatchStatus.QUEUED, sa_type=String)
    total: int = 0
    processed: int = 0
    created_at: datetime = Field(default_factory=utcnow)


class ImageRecord(SQLModel, table=True):
    # "Record" suffix avoids clashing with the pipeline's `Image` array type.
    __tablename__ = "image"

    id: int | None = Field(default=None, primary_key=True)
    batch_id: int = Field(foreign_key="batch.id", index=True)
    position: int  # order within the batch (base-pair index on the DNA helix)
    filename: str  # original upload name, for display
    path: str  # stored file, relative to the uploads dir
    width: int = 0
    height: int = 0
    done: bool = False
    meta_score: float | None = None  # P(issue) from the meta-model
    flagged: bool = False  # meta_score ≥ the model's threshold
    in_audit: bool = False  # random unflagged sample sent to review (to measure misses)
    reasons: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    heatmap_path: str | None = None
    model_version_id: int | None = Field(default=None, foreign_key="model_version.id")


class Feature(SQLModel, table=True):
    image_id: int = Field(foreign_key="image.id", primary_key=True)
    name: str = Field(primary_key=True)
    value: float | None = None  # NULL = not measurable (e.g. no face → no EAR)


class DetectionRecord(SQLModel, table=True):
    __tablename__ = "detection"

    id: int | None = Field(default=None, primary_key=True)
    image_id: int = Field(foreign_key="image.id", index=True)
    kind: str
    x: int
    y: int
    w: int
    h: int
    label: str
    confidence: float


class Review(SQLModel, table=True):
    # One verdict per image; re-reviewing overwrites it.
    __table_args__ = (UniqueConstraint("image_id"),)

    id: int | None = Field(default=None, primary_key=True)
    image_id: int = Field(foreign_key="image.id", index=True)
    decision: Decision = Field(sa_type=String)
    created_at: datetime = Field(default_factory=utcnow)


class ModelVersion(SQLModel, table=True):
    __tablename__ = "model_version"

    id: int | None = Field(default=None, primary_key=True)
    profile: Profile = Field(sa_type=String, index=True)
    version: int  # 1, 2, 3 … per profile
    path: str  # joblib file, relative to settings.meta_dir
    threshold: float = 0.5  # flag when meta_score ≥ threshold
    is_active: bool = False
    n_train: int = 0
    n_human: int = 0
    metrics: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utcnow)
