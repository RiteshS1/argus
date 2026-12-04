"""Image-quality check: blur, exposure and noise with classical CV (no ML).

These are fast, deterministic signal-processing measurements. They run on
every profile, and their numbers are some of the most useful features for
the meta-model.

All measurements run on a grayscale copy resized to a fixed width, so a
12-megapixel photo and a 250 px thumbnail land on comparable scales.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from app.pipeline.base import CheckResult, Image

ANALYSIS_WIDTH = 320  # px; every image is resized to this width before measuring
SHARPNESS_GRID = 4  # sharpness is measured on a 4×4 grid of tiles (see laplacian_variance)


@dataclass(frozen=True)
class QualityThresholds:
    """Rule thresholds for the human-readable reasons, one set per profile.

    The values were calibrated from the synthetic seed set: each one sits
    between the median of the OK images and the median of the real issues
    (see docs/FILES.md). Portraits (smooth backgrounds) and concrete textures
    have very different natural sharpness, so one global number can't fit
    both. The meta-model doesn't use these: it learns its own boundaries
    from the raw features.
    """

    blur_var_min: float  # median tile Laplacian variance below this → blurry
    brightness_min: float  # mean intensity (0–255) below this → too dark
    brightness_max: float  # …above this → too bright
    noise_sigma_max: float  # estimated noise std above this → noisy
    clip_fraction_max: float = 0.40  # >40% crushed-black / blown-white pixels


PORTRAIT_THRESHOLDS = QualityThresholds(
    blur_var_min=7.0, brightness_min=30.0, brightness_max=180.0, noise_sigma_max=5.5
)
INSPECTION_THRESHOLDS = QualityThresholds(
    blur_var_min=3.0, brightness_min=60.0, brightness_max=215.0, noise_sigma_max=8.0
)

DARK_LEVEL, BRIGHT_LEVEL = 10, 245  # pixel values treated as "clipped"

# Immerkær's noise-estimation kernel: the difference of two Laplacians. It
# cancels smooth image structure (edges, gradients), leaving mostly noise.
_NOISE_KERNEL = np.array([[1, -2, 1], [-2, 4, -2], [1, -2, 1]], dtype=np.float64)


def to_analysis_gray(image: Image) -> np.ndarray:
    """Grayscale + resize to ANALYSIS_WIDTH, keeping the aspect ratio."""
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    new_h = max(1, round(h * ANALYSIS_WIDTH / w))
    # INTER_AREA is the right filter for shrinking (it averages, avoiding aliasing).
    return cv2.resize(gray, (ANALYSIS_WIDTH, new_h), interpolation=cv2.INTER_AREA)


def laplacian_variance(gray: np.ndarray, grid: int = SHARPNESS_GRID) -> float:
    """Sharpness score: median over a grid of tiles of the Laplacian variance.

    The Laplacian (second derivative) responds to rapid intensity changes,
    i.e. edges. A sharp image has many strong edges, so its response varies a
    lot; blur smooths edges away and the variance collapses toward zero.

    Why a *median of tiles* instead of one global variance? A small, very
    sharp overlay (a burned-in timestamp, a logo) would dominate a global
    variance and make a blurry photo look sharp. With a 4×4 grid the overlay
    only touches 1–2 of 16 tiles, and the median ignores them (robust
    statistics).
    """
    lap = cv2.Laplacian(gray, cv2.CV_64F)
    h, w = lap.shape
    tile_vars = [
        lap[r * h // grid : (r + 1) * h // grid, c * w // grid : (c + 1) * w // grid].var()
        for r in range(grid)
        for c in range(grid)
    ]
    return float(np.median(tile_vars))


def estimate_noise(gray: np.ndarray) -> float:
    """Immerkær (1996) fast noise std estimate.

    sigma = sqrt(pi/2) * 1/(6(W-2)(H-2)) * Σ|I * N|

    The sqrt(pi/2) factor converts a mean absolute value into a standard
    deviation for Gaussian noise; 6 is the kernel's normalisation.
    """
    h, w = gray.shape
    response = cv2.filter2D(gray.astype(np.float64), -1, _NOISE_KERNEL)
    # Ignore the 1-px border where the filter sees padding, not real pixels.
    total = np.abs(response[1:-1, 1:-1]).sum()
    return float(np.sqrt(np.pi / 2) * total / (6 * (w - 2) * (h - 2)))


class QualityCheck:
    """Blur / exposure / noise measurements plus rule-based reasons."""

    name = "quality"

    def __init__(self, thresholds: QualityThresholds) -> None:
        # Thresholds are injected (dependency injection), so the same class
        # serves every profile and tests can pass their own values.
        self.t = thresholds

    def run(self, image: Image) -> CheckResult:
        gray = to_analysis_gray(image)

        features = {
            "blur_var": laplacian_variance(gray),
            "brightness": float(gray.mean()),
            "contrast": float(gray.std()),
            "dark_clip": float((gray <= DARK_LEVEL).mean()),  # fraction of crushed blacks
            "bright_clip": float((gray >= BRIGHT_LEVEL).mean()),  # fraction of blown whites
            "noise_sigma": estimate_noise(gray),
        }

        t, reasons = self.t, []
        if features["blur_var"] < t.blur_var_min:
            reasons.append("Blurry")
        if features["brightness"] < t.brightness_min or features["dark_clip"] > t.clip_fraction_max:
            reasons.append("Underexposed")
        if (
            features["brightness"] > t.brightness_max
            or features["bright_clip"] > t.clip_fraction_max
        ):
            reasons.append("Overexposed")
        if features["noise_sigma"] > t.noise_sigma_max:
            reasons.append("Noisy")

        return CheckResult(check=self.name, features=features, reasons=reasons)
