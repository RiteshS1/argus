"""Which checks run for which profile, with every model loaded exactly once.

Profile gating keeps CPU inference fast: portraits never pay for OCR or the
crack CNN, and inspection photos never run face landmarking.

    portrait   → quality + faces
    inspection → quality + ocr + crack

`CheckRegistry.load()` is called once in the FastAPI lifespan. Request
handlers and the batch runner receive the already-built registry (dependency
injection) and never construct models themselves.
"""

from __future__ import annotations

from app.config import Settings
from app.domain import Profile
from app.pipeline.base import Check
from app.pipeline.defects import CrackCheck
from app.pipeline.faces import FaceCheck
from app.pipeline.ocr import OcrCheck
from app.pipeline.quality import INSPECTION_THRESHOLDS, PORTRAIT_THRESHOLDS, QualityCheck


class CheckRegistry:
    """Holds the ordered check list for each profile."""

    def __init__(self, checks: dict[Profile, list[Check]]) -> None:
        self._checks = checks

    @classmethod
    def load(cls, settings: Settings) -> CheckRegistry:
        """Build every check and its model (slow: call once at startup)."""
        return cls(
            {
                Profile.PORTRAIT: [
                    QualityCheck(PORTRAIT_THRESHOLDS),
                    FaceCheck(settings.models_dir / "face_landmarker.task"),
                ],
                Profile.INSPECTION: [
                    QualityCheck(INSPECTION_THRESHOLDS),
                    OcrCheck(settings.models_dir / "easyocr"),
                    CrackCheck(settings.models_dir / "crack_mobilenetv3.pt"),
                ],
            }
        )

    def for_profile(self, profile: Profile) -> list[Check]:
        return self._checks[profile]

    def close(self) -> None:
        """Release native resources of checks that hold them (e.g. MediaPipe)."""
        for checks in self._checks.values():
            for check in checks:
                close = getattr(check, "close", None)
                if callable(close):
                    close()
