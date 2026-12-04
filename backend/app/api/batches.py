"""Batch routes: upload, demo batches, listing, review queue and live progress (SSE)."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from pathlib import Path

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from app.api.views import batch_out, decisions_for, image_summary
from app.config import Settings
from app.deps import get_bus, get_runner, get_session, get_settings_dep
from app.domain import BatchStatus, Profile
from app.events import EventBus
from app.models import Batch, ImageRecord
from app.runner import BatchRunner
from app.schemas import BatchDetail, BatchOut, ImageSummary

router = APIRouter(prefix="/batches", tags=["batches"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def create_batch(
    s: Session,
    settings: Settings,
    runner: BatchRunner,
    name: str,
    profile: Profile,
    files: list[tuple[str, bytes]],
) -> Batch:
    """Validate, store and enqueue a batch. Shared by upload and demo routes."""
    if not files:
        raise HTTPException(422, "No images provided")
    if len(files) > settings.max_batch_files:
        raise HTTPException(422, f"At most {settings.max_batch_files} images per batch")

    batch = Batch(name=name or f"{profile.value.title()} batch", profile=profile, total=len(files))
    s.add(batch)
    s.flush()  # assigns batch.id without committing yet

    folder = settings.uploads_dir / f"batch_{batch.id}"
    folder.mkdir(parents=True, exist_ok=True)
    for position, (filename, data) in enumerate(files):
        ext = Path(filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(422, f"{filename}: unsupported file type")
        if len(data) > settings.max_file_mb * 1e6:
            raise HTTPException(422, f"{filename}: larger than {settings.max_file_mb} MB")
        # Decode to prove it's really an image (never trust the extension alone).
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            raise HTTPException(422, f"{filename}: not a readable image")

        stored = Path(f"batch_{batch.id}") / f"{position:03d}{ext}"  # never use the client's name
        (settings.uploads_dir / stored).write_bytes(data)
        h, w = img.shape[:2]
        s.add(
            ImageRecord(
                batch_id=batch.id,
                position=position,
                filename=Path(filename).name,
                path=str(stored),
                width=w,
                height=h,
            )
        )
    s.commit()  # all-or-nothing: an invalid file aborts the whole batch
    s.refresh(batch)
    runner.submit(batch.id)
    return batch


@router.post("", status_code=201)
async def upload_batch(
    profile: Profile = Form(),
    name: str = Form(""),
    files: list[UploadFile] = File(),
    s: Session = Depends(get_session),
    settings: Settings = Depends(get_settings_dep),
    runner: BatchRunner = Depends(get_runner),
) -> BatchOut:
    contents = [(f.filename or "image", await f.read()) for f in files]
    return batch_out(s, create_batch(s, settings, runner, name, profile, contents))


@router.post("/demo/{profile}", status_code=201)
def demo_batch(
    profile: Profile,
    s: Session = Depends(get_session),
    settings: Settings = Depends(get_settings_dep),
    runner: BatchRunner = Depends(get_runner),
) -> BatchOut:
    """Create a batch from the bundled demo images (handy for a quick look)."""
    paths = sorted((settings.demo_dir / profile.value / "images").glob("*.jpg"))
    files = [(p.name, p.read_bytes()) for p in paths]
    return batch_out(s, create_batch(s, settings, runner, "Demo batch", profile, files))


@router.get("")
def list_batches(s: Session = Depends(get_session)) -> list[BatchOut]:
    batches = s.exec(select(Batch).order_by(Batch.id.desc())).all()
    return [batch_out(s, b) for b in batches]


def get_batch_or_404(s: Session, batch_id: int) -> Batch:
    batch = s.get(Batch, batch_id)
    if not batch:
        raise HTTPException(404, "Batch not found")
    return batch


@router.get("/{batch_id}")
def get_batch(batch_id: int, s: Session = Depends(get_session)) -> BatchDetail:
    batch = get_batch_or_404(s, batch_id)
    images = s.exec(
        select(ImageRecord).where(ImageRecord.batch_id == batch_id).order_by(ImageRecord.position)
    ).all()
    decisions = decisions_for(s, [im.id for im in images])
    return BatchDetail(
        **batch_out(s, batch).model_dump(),
        images=[image_summary(im, decisions.get(im.id)) for im in images],
    )


@router.get("/{batch_id}/queue")
def review_queue(batch_id: int, s: Session = Depends(get_session)) -> list[ImageSummary]:
    """Images needing a human: flagged ones (highest score first), then the audit sample."""
    get_batch_or_404(s, batch_id)
    images = s.exec(
        select(ImageRecord).where(
            ImageRecord.batch_id == batch_id, ImageRecord.flagged | ImageRecord.in_audit
        )
    ).all()
    decisions = decisions_for(s, [im.id for im in images])
    images = sorted(images, key=lambda im: (not im.flagged, -(im.meta_score or 0)))
    return [image_summary(im, decisions.get(im.id)) for im in images]


@router.get("/{batch_id}/events")
async def batch_events(
    batch_id: int,
    s: Session = Depends(get_session),
    bus: EventBus = Depends(get_bus),
) -> StreamingResponse:
    """Server-Sent Events: a long-lived HTTP response streaming `event:`/`data:` lines.

    SSE fits here better than WebSockets: traffic is one-way (server → browser),
    it's plain HTTP (proxies and HF Spaces handle it), and the browser's
    EventSource reconnects automatically.
    """
    batch = get_batch_or_404(s, batch_id)
    finished = batch.status in (BatchStatus.DONE, BatchStatus.FAILED)
    replayable = bus.has_history(batch_id)

    async def stream() -> AsyncIterator[str]:
        if finished and not replayable:
            # E.g. after a server restart: history is gone, but the result is in the DB.
            yield sse({"type": "batch_done", "snapshot": True})
            return
        async for event in bus.subscribe(batch_id):
            yield sse(event)

    headers = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}  # disable proxy buffering
    return StreamingResponse(stream(), media_type="text/event-stream", headers=headers)


def sse(event: dict) -> str:
    """Format one SSE message: named event + JSON payload + blank line terminator."""
    return f"event: {event['type']}\ndata: {json.dumps(event)}\n\n"
