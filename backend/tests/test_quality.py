"""Quality check: features move correctly and rules fire on clear cases."""

import cv2
import numpy as np
import pytest

from app.pipeline.quality import (
    INSPECTION_THRESHOLDS,
    QualityCheck,
    estimate_noise,
    laplacian_variance,
)


@pytest.fixture
def scene() -> np.ndarray:
    """A synthetic 'photo': mid-grey background with sharp shapes everywhere."""
    img = np.full((240, 320, 3), 128, np.uint8)
    for x in range(10, 320, 40):
        for y in range(10, 240, 40):
            cv2.rectangle(img, (x, y), (x + 18, y + 18), (230, 230, 230), -1)
    return img


@pytest.fixture
def check() -> QualityCheck:
    return QualityCheck(INSPECTION_THRESHOLDS)


def test_sharp_image_has_no_reasons(scene: np.ndarray, check: QualityCheck) -> None:
    assert check.run(scene).reasons == []


def test_blur_is_detected(scene: np.ndarray, check: QualityCheck) -> None:
    blurred = cv2.GaussianBlur(scene, (0, 0), 6)
    result = check.run(blurred)
    assert "Blurry" in result.reasons
    assert result.features["blur_var"] < check.run(scene).features["blur_var"]


def test_dark_and_bright_are_detected(scene: np.ndarray, check: QualityCheck) -> None:
    assert "Underexposed" in check.run((scene * 0.1).astype(np.uint8)).reasons
    assert "Overexposed" in check.run(np.full_like(scene, 250)).reasons


def test_noise_estimate_tracks_added_noise() -> None:
    flat = np.full((200, 200), 128, np.float64)
    rng = np.random.default_rng(0)
    noisy = np.clip(flat + rng.normal(0, 10, flat.shape), 0, 255).astype(np.uint8)
    # Immerkær's estimator should recover roughly the true sigma (10).
    assert 8 < estimate_noise(noisy) < 12


def test_overlay_does_not_fake_sharpness() -> None:
    """A sharp stamp in one corner must not make a blurry frame look sharp."""
    rng = np.random.default_rng(1)
    blurry = cv2.GaussianBlur(rng.integers(0, 255, (240, 320), dtype=np.uint8), (0, 0), 5)
    stamped = blurry.copy()
    cv2.putText(stamped, "2026-01-01 12:00", (5, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, 255, 2)
    assert laplacian_variance(stamped) < 2 * laplacian_variance(blurry)
