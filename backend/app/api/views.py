"""DB rows → API schemas. Shared by several routers (DRY)."""

from __future__ import annotations

from sqlalchemy import func
from sqlmodel import Session, select

from app.models import Batch, ImageRecord, Review
from app.schemas import BatchOut, ImageSummary


def decisions_for(s: Session, image_ids: list[int]) -> dict[int, str]:
    """image_id → decision for the given images (one query, no N+1 problem)."""
    if not image_ids:
        return {}
    rows = s.exec(select(Review.image_id, Review.decision).where(Review.image_id.in_(image_ids)))
    return dict(rows.all())


def image_summary(record: ImageRecord, decision: str | None) -> ImageSummary:
    return ImageSummary(
        id=record.id,
        batch_id=record.batch_id,
        position=record.position,
        filename=record.filename,
        done=record.done,
        meta_score=record.meta_score,
        flagged=record.flagged,
        in_audit=record.in_audit,
        reasons=record.reasons or [],
        decision=decision,
    )


def batch_out(s: Session, batch: Batch) -> BatchOut:
    """Batch plus counts computed in SQL (flagged, audit, reviewed)."""
    in_batch = ImageRecord.batch_id == batch.id
    flagged = s.exec(select(func.count()).where(in_batch, ImageRecord.flagged)).one()
    audit = s.exec(select(func.count()).where(in_batch, ImageRecord.in_audit)).one()
    reviewed = s.exec(
        select(func.count()).select_from(Review).join(ImageRecord).where(in_batch)
    ).one()
    return BatchOut(
        **batch.model_dump(include=set(BatchOut.model_fields) - {"flagged", "audit", "reviewed"}),
        flagged=flagged,
        audit=audit,
        reviewed=reviewed,
    )
