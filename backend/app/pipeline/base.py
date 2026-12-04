"""The contract every pipeline check follows.

Each check (quality, faces, OCR, crack) does one job: look at an image and
report
- **features**: named numbers (e.g. `blur_var=42.1`) the LightGBM meta-model
  learns from;
- **reasons**: human-readable rule hits ("Blurry") shown to reviewers;
- **detections**: boxes to draw (faces, text, cracks);
- optionally a **heatmap** (Grad-CAM for the crack model).

Because all checks share the `Check` protocol, the runner can treat them
uniformly: it loops over "whatever checks this profile has" and never
needs an if/else per check type. That's polymorphism + Open/Closed:
adding a check means writing one class and registering it, without editing
the runner.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol

import numpy as np

Image = np.ndarray  # H×W×3 uint8 in BGR order (OpenCV convention)


@dataclass(frozen=True)
class Detection:
    """Something located in the image. Box is (x, y, w, h) in pixels."""

    kind: str  # "face" | "text" | "crack"
    box: tuple[int, int, int, int]
    label: str
    confidence: float


@dataclass
class CheckResult:
    """Everything one check learned about one image."""

    check: str
    features: dict[str, float]
    reasons: list[str] = field(default_factory=list)
    detections: list[Detection] = field(default_factory=list)
    heatmap: np.ndarray | None = None  # H×W float in [0,1], same size as the image


class Check(Protocol):
    """Structural interface: any class with `name` and `run()` is a Check.

    `Protocol` means duck typing checked by the type checker: no base class
    inheritance is required.
    """

    name: str

    def run(self, image: Image) -> CheckResult: ...
