"""Background batch processing: pipeline → meta-score → DB → live events.

Uploads return immediately; the heavy work happens here, on a single
background worker thread (`max_workers=1`). One worker means:
- batches are processed in arrival order (a simple FIFO queue);
- the ML models are never called from two threads at once, which matters
  because MediaPipe and PyTorch inference aren't guaranteed thread-safe.

Scale-up path: a Redis-backed task queue (Celery/RQ/arq) with separate
worker processes, so web requests and inference stop sharing one machine.
"""

from __future__ import annotations

import logging
import random
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from sqlalchemy import Engine
from sqlmodel import Session, select

from app.config import Settings
from app.domain import BatchStatus
from app.events import EventBus
from app.meta.service import MetaService
from app.models import Batch, DetectionRecord, Feature, ImageRecord
from app.pipeline.analyze import Analysis, analyze
from app.pipeline.registry import CheckRegistry

log = logging.getLogger(__name__)


def save_heatmap(heatmap: np.ndarray, path: Path) -> None:
    """Save a [0,1] heatmap as a colourised PNG whose alpha follows the heat,
    so cold regions are transparent when the UI lays it over the photo."""
    heat = (np.clip(heatmap, 0, 1) * 255).astype(np.uint8)
    bgr = cv2.applyColorMap(heat, cv2.COLORMAP_INFERNO)
    bgra = np.dstack([bgr, heat])  # 4th channel = alpha
    cv2.imwrite(str(path), bgra)


class BatchRunner:
    def __init__(
        self,
        engine: Engine,
        settings: Settings,
        registry: CheckRegistry,
        meta: MetaService,
        bus: EventBus,
    ) -> None:
        self._engine, self._settings = engine, settings
        self._registry, self._meta, self._bus = registry, meta, bus
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="batch-runner")

    def submit(self, batch_id: int) -> None:
        self._executor.submit(self._safe_process, batch_id)

    def shutdown(self) -> None:
        self._executor.shutdown(wait=False, cancel_futures=True)

    def _safe_process(self, batch_id: int) -> None:
        """Executor swallows exceptions silently, so catch, log and report them."""
        try:
            self._process(batch_id)
        except Exception:
            log.exception("batch %s failed", batch_id)
            with Session(self._engine) as s:
                batch = s.get(Batch, batch_id)
                batch.status = BatchStatus.FAILED
                s.add(batch)
                s.commit()
            self._bus.publish(batch_id, {"type": "batch_failed"})

    def _process(self, batch_id: int) -> None:
        with Session(self._engine) as s:
            batch = s.get(Batch, batch_id)
            images = s.exec(
                select(ImageRecord)
                .where(ImageRecord.batch_id == batch_id)
                .order_by(ImageRecord.position)
            ).all()
            batch.status = BatchStatus.PROCESSING
            s.add(batch)
            s.commit()

            checks = self._registry.for_profile(batch.profile)
            self._bus.publish(
                batch_id,
                {
                    "type": "batch_start",
                    "total": len(images),
                    "stages": [c.name for c in checks] + ["meta"],
                    "images": [{"id": im.id, "position": im.position} for im in images],
                },
            )

            for record in images:
                self._process_image(s, batch, record, checks)
                batch.processed += 1
                s.add(batch)
                s.commit()

            audited = self._pick_audit_sample(s, images)
            batch.status = BatchStatus.DONE
            s.add(batch)
            s.commit()
            self._bus.publish(
                batch_id,
                {
                    "type": "batch_done",
                    "flagged": sum(im.flagged for im in images),
                    "audit": audited,
                    "total": len(images),
                },
            )

    def _process_image(self, s: Session, batch: Batch, record: ImageRecord, checks) -> None:
        def on_stage(stage: str) -> None:
            self._bus.publish(
                batch.id,
                {
                    "type": "stage",
                    "image_id": record.id,
                    "position": record.position,
                    "stage": stage,
                },
            )

        image = cv2.imread(str(self._settings.uploads_dir / record.path))
        analysis = analyze(image, checks, on_stage=on_stage)
        on_stage("meta")
        score, flagged, version_id = self._meta.score(batch.profile, analysis.features)

        self._store(s, record, analysis)
        record.meta_score, record.flagged = round(score, 4), flagged
        record.reasons, record.model_version_id, record.done = analysis.reasons, version_id, True
        s.add(record)

        self._bus.publish(
            batch.id,
            {
                "type": "image_done",
                "image_id": record.id,
                "position": record.position,
                "score": record.meta_score,
                "flagged": flagged,
                "reasons": analysis.reasons,
            },
        )

    def _store(self, s: Session, record: ImageRecord, analysis: Analysis) -> None:
        """Persist features (long format), detections and the heatmap file."""
        for name, value in analysis.features.items():
            # NaN can't be stored meaningfully in SQL; NULL is the honest "unknown".
            s.add(Feature(image_id=record.id, name=name, value=None if np.isnan(value) else value))
        for d in analysis.detections:
            x, y, w, h = d.box
            s.add(
                DetectionRecord(
                    image_id=record.id,
                    kind=d.kind,
                    x=x,
                    y=y,
                    w=w,
                    h=h,
                    label=d.label,
                    confidence=round(d.confidence, 4),
                )
            )
        if analysis.heatmap is not None:
            rel = Path(record.path).with_suffix(".heat.png")
            save_heatmap(analysis.heatmap, self._settings.uploads_dir / rel)
            record.heatmap_path = str(rel)

    def _pick_audit_sample(self, s: Session, images: list[ImageRecord]) -> int:
        """Send a random share of unflagged images to review (at least one).

        Seeded by batch id so the choice is reproducible, which helps debugging.
        """
        unflagged = [im for im in images if not im.flagged]
        if not unflagged:
            return 0
        k = max(1, round(len(unflagged) * self._settings.audit_fraction))
        for im in random.Random(images[0].batch_id).sample(unflagged, k):
            im.in_audit = True
            s.add(im)
        s.commit()
        return k
