"""Run a profile's checks on one image and merge their outputs.

Used by both the live batch runner and the offline seed script, so features
are always computed by the same code path (no training/serving skew).
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np

from app.pipeline.base import Check, Detection, Image


@dataclass
class Analysis:
    """The merged result of every check for one image."""

    features: dict[str, float] = field(default_factory=dict)
    reasons: list[str] = field(default_factory=list)
    detections: list[Detection] = field(default_factory=list)
    heatmap: np.ndarray | None = None


def analyze(
    image: Image,
    checks: list[Check],
    on_stage: Callable[[str], None] | None = None,
) -> Analysis:
    """Run `checks` in order. `on_stage(name)` fires before each check, which is
    how the UI's DNA helix learns which stage an image is in."""
    out = Analysis()
    for check in checks:
        if on_stage:
            on_stage(check.name)
        result = check.run(image)
        out.features.update(result.features)
        out.reasons += result.reasons
        out.detections += result.detections
        if result.heatmap is not None:
            out.heatmap = result.heatmap
    return out
