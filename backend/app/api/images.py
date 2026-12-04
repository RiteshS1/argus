"""Image routes: full detail (features, boxes, SHAP), files, and the review verdict."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlmodel import Session, select

from app.api.views import image_summary
from app.config import Settings
from app.deps import get_meta, get_session, get_settings_dep
from app.meta.service import MetaService
from app.models import Batch, DetectionRecord, Feature, ImageRecord, Review
from app.schemas import BoxOut, ImageDetail, ImageSummary, ReviewIn

router = APIRouter(prefix="/images", tags=["images"])


def get_image_or_404(s: Session, image_id: int) -> ImageRecord:
    record = s.get(ImageRecord, image_id)
    if not record:
        raise HTTPException(404, "Image not found")
    return record


@router.get("/{image_id}")
def image_detail(
    image_id: int,
    s: Session = Depends(get_session),
    meta: MetaService = Depends(get_meta),
) -> ImageDetail:
    record = get_image_or_404(s, image_id)
    profile = s.get(Batch, record.batch_id).profile
    features = {
        f.name: f.value for f in s.exec(select(Feature).where(Feature.image_id == image_id))
    }
    boxes = s.exec(select(DetectionRecord).where(DetectionRecord.image_id == image_id)).all()
    review = s.exec(select(Review).where(Review.image_id == image_id)).first()

    # SHAP needs NaN (not None) for missing values.
    numeric = {k: float("nan") if v is None else v for k, v in features.items()}
    explanation = meta.explain(profile, numeric) if record.done else []

    return ImageDetail(
        **image_summary(record, review.decision if review else None).model_dump(),
        width=record.width,
        height=record.height,
        has_heatmap=record.heatmap_path is not None,
        features=features,
        detections=[BoxOut.model_validate(b, from_attributes=True) for b in boxes],
        explanation=explanation,
        threshold=meta.active(profile).threshold,
    )


@router.get("/{image_id}/file")
def image_file(
    image_id: int,
    s: Session = Depends(get_session),
    settings: Settings = Depends(get_settings_dep),
) -> FileResponse:
    return FileResponse(settings.uploads_dir / get_image_or_404(s, image_id).path)


@router.get("/{image_id}/heatmap")
def image_heatmap(
    image_id: int,
    s: Session = Depends(get_session),
    settings: Settings = Depends(get_settings_dep),
) -> FileResponse:
    record = get_image_or_404(s, image_id)
    if not record.heatmap_path:
        raise HTTPException(404, "No heatmap for this image")
    return FileResponse(settings.uploads_dir / record.heatmap_path, media_type="image/png")


@router.put("/{image_id}/review")
def review_image(image_id: int, body: ReviewIn, s: Session = Depends(get_session)) -> ImageSummary:
    """Record (or overwrite) the human verdict: an upsert keyed by image_id."""
    record = get_image_or_404(s, image_id)
    review = s.exec(select(Review).where(Review.image_id == image_id)).first()
    if review:
        review.decision = body.decision
    else:
        review = Review(image_id=image_id, decision=body.decision)
    s.add(review)
    s.commit()
    return image_summary(record, body.decision)
