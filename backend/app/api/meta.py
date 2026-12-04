"""Meta-model routes: versions, retraining, threshold and Metrics Lab data.

Retraining and threshold updates are plain `def` handlers. FastAPI runs those
in a worker thread pool, so a few seconds of CPU-bound training never blocks
the async event loop (which keeps serving SSE and other requests).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.deps import get_meta, get_session
from app.domain import Profile
from app.meta.service import MetaService
from app.models import ModelVersion
from app.schemas import MetricsOut, ModelVersionOut, ThresholdIn

router = APIRouter(prefix="/meta", tags=["meta-model"])


def to_out(row: ModelVersion) -> ModelVersionOut:
    return ModelVersionOut.model_validate(row, from_attributes=True)


@router.get("/{profile}/versions")
def versions(profile: Profile, s: Session = Depends(get_session)) -> list[ModelVersionOut]:
    rows = s.exec(
        select(ModelVersion)
        .where(ModelVersion.profile == profile)
        .order_by(ModelVersion.version.desc())
    ).all()
    return [to_out(r) for r in rows]


@router.post("/{profile}/retrain")
def retrain(profile: Profile, meta: MetaService = Depends(get_meta)) -> ModelVersionOut:
    return to_out(meta.retrain(profile))


@router.put("/{profile}/threshold")
def set_threshold(
    profile: Profile, body: ThresholdIn, meta: MetaService = Depends(get_meta)
) -> ModelVersionOut:
    return to_out(meta.set_threshold(profile, body.threshold))


@router.get("/{profile}/metrics")
def metrics(profile: Profile, meta: MetaService = Depends(get_meta)) -> MetricsOut:
    points = meta.metrics_points(profile)
    return MetricsOut(profile=profile, threshold=meta.active(profile).threshold, **points)
