"""OCR check for inspection photos: is the capture timestamp present and readable?

Inspection cameras burn a timestamp into every photo, and a photo without a
legible timestamp can't be used as evidence. EasyOCR (a CRAFT text
detector + CRNN recogniser, both PyTorch) finds text boxes and reads them.

OCR is noisy. It often misreads ':' as '.' or '*', or drops a space, so the
timestamp pattern accepts any separator instead of demanding perfect text.
"""

from __future__ import annotations

import re
from pathlib import Path

import easyocr
import numpy as np

from app.pipeline.base import CheckResult, Detection, Image

# Date like 2026-10-23 / 2026.10.23 / 20261023, then optionally a time like
# 09:00:34 / 09.00.34 / 09*00*34. `[^\d]?` = "one optional non-digit separator".
TIMESTAMP_RE = re.compile(
    r"(20\d{2})[^\d]?(\d{2})[^\d]?(\d{2})(?:[^\d]{0,2}(\d{2})[^\d](\d{2})[^\d](\d{2}))?"
)
MIN_STAMP_CONFIDENCE = 0.30  # below this, the stamp counts as unreadable
NAN = float("nan")


def find_timestamp(text: str) -> bool:
    """True when `text` contains a plausible date (month 1–12, day 1–31)."""
    for m in TIMESTAMP_RE.finditer(text):
        month, day = int(m.group(2)), int(m.group(3))
        if 1 <= month <= 12 and 1 <= day <= 31:
            return True
    return False


def quad_to_box(quad: list[list[float]]) -> tuple[int, int, int, int]:
    """EasyOCR returns 4 corner points; convert to an axis-aligned (x, y, w, h)."""
    pts = np.asarray(quad)
    x0, y0 = pts.min(axis=0)
    x1, y1 = pts.max(axis=0)
    return int(x0), int(y0), int(x1 - x0), int(y1 - y0)


class OcrCheck:
    """Read all text; report whether a valid timestamp was found and how confidently."""

    name = "ocr"

    def __init__(self, model_dir: Path) -> None:
        # gpu=False: inference runs on CPU locally and on HF Spaces alike.
        # model_storage_directory keeps the weights inside models/ so Docker
        # can bake them into the image (no download at container start).
        self._reader = easyocr.Reader(
            ["en"], gpu=False, model_storage_directory=str(model_dir), verbose=False
        )

    def run(self, image: Image) -> CheckResult:
        # Each hit is (corner points, text, confidence in [0, 1]).
        hits = self._reader.readtext(image)

        stamp_conf = [conf for _, text, conf in hits if find_timestamp(text)]
        features = {
            "text_boxes": float(len(hits)),
            "ocr_conf_mean": float(np.mean([c for *_, c in hits])) if hits else NAN,
            "has_timestamp": float(bool(stamp_conf)),
            "stamp_conf": float(max(stamp_conf)) if stamp_conf else NAN,
        }

        reasons = []
        if not stamp_conf:
            reasons.append("Timestamp missing")
        elif features["stamp_conf"] < MIN_STAMP_CONFIDENCE:
            reasons.append("Timestamp unreadable")

        detections = [
            Detection(kind="text", box=quad_to_box(quad), label=text, confidence=float(conf))
            for quad, text, conf in hits
        ]
        return CheckResult(self.name, features, reasons=reasons, detections=detections)
