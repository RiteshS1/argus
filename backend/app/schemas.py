"""API request/response shapes (Pydantic).

Kept separate from the DB tables on purpose: the API contract can stay stable
while tables change, and internal columns (file paths) never leak to clients.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.domain import BatchStatus, Decision, Profile


class BatchOut(BaseModel):
    id: int
    name: str
    profile: Profile
    status: BatchStatus
    total: int
    processed: int
    flagged: int
    audit: int
    reviewed: int
    created_at: datetime


class BoxOut(BaseModel):
    kind: str
    x: int
    y: int
    w: int
    h: int
    label: str
    confidence: float


class ImageSummary(BaseModel):
    id: int
    batch_id: int
    position: int
    filename: str
    done: bool
    meta_score: float | None
    flagged: bool
    in_audit: bool
    reasons: list[str]
    decision: Decision | None


class ShapItem(BaseModel):
    feature: str
    value: float | None
    contribution: float


class ImageDetail(ImageSummary):
    width: int
    height: int
    has_heatmap: bool
    features: dict[str, float | None]
    detections: list[BoxOut]
    explanation: list[ShapItem]
    threshold: float


class BatchDetail(BatchOut):
    images: list[ImageSummary]


class ReviewIn(BaseModel):
    decision: Decision


class ModelVersionOut(BaseModel):
    id: int
    profile: Profile
    version: int
    threshold: float
    is_active: bool
    n_train: int
    n_human: int
    metrics: dict
    created_at: datetime


class ThresholdIn(BaseModel):
    threshold: float = Field(ge=0.0, le=1.0)


class ScorePoint(BaseModel):
    score: float
    label: int


class MetricsOut(BaseModel):
    profile: Profile
    threshold: float
    seed: list[ScorePoint]  # out-of-fold CV predictions of the active model
    reviewed: list[ScorePoint]  # live predictions on human-reviewed images
