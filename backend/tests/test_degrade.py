"""Degradations must move image statistics in the expected direction."""

import cv2
import numpy as np
import pytest

from scripts import degrade


@pytest.fixture
def textured() -> np.ndarray:
    """A random-texture image: plenty of edges, mid brightness."""
    rng = np.random.default_rng(0)
    return rng.integers(60, 200, size=(128, 128, 3), dtype=np.uint8)


def sharpness(img: np.ndarray) -> float:
    """Variance of the Laplacian (higher = more edges = sharper)."""
    return float(cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var())


def test_more_blur_means_less_sharpness(textured: np.ndarray) -> None:
    mild, strong = degrade.gaussian_blur(textured, 0.1), degrade.gaussian_blur(textured, 0.9)
    assert sharpness(textured) > sharpness(mild) > sharpness(strong)


def test_motion_blur_reduces_sharpness(textured: np.ndarray) -> None:
    blurred = degrade.motion_blur(textured, 0.8, np.random.default_rng(1))
    assert sharpness(blurred) < sharpness(textured)


def test_exposure_shifts_brightness(textured: np.ndarray) -> None:
    assert degrade.underexpose(textured, 0.8).mean() < textured.mean()
    assert degrade.overexpose(textured, 0.8).mean() > textured.mean()


def test_cut_off_keeps_shape(textured: np.ndarray) -> None:
    out = degrade.cut_off(textured, 0.5, np.random.default_rng(2))
    assert out.shape == textured.shape


def test_stamp_changes_bottom_left_only(textured: np.ndarray) -> None:
    out = degrade.stamp_timestamp(textured, "2026-01-01 00:00:00 CAM-01")
    assert not np.array_equal(out[-30:, :100], textured[-30:, :100])
    assert np.array_equal(out[:40], textured[:40])  # top rows untouched
