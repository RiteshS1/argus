"""Crack check: heatmap helper + model smoke test (skipped without weights)."""

from pathlib import Path

import cv2
import numpy as np
import pandas as pd
import pytest

from app.config import get_settings
from app.pipeline.defects import heatmap_box

WEIGHTS = get_settings().models_dir / "crack_mobilenetv3.pt"
DEMO = Path(__file__).resolve().parents[1] / "assets" / "demo" / "inspection"


def test_heatmap_box_finds_hot_region() -> None:
    heat = np.zeros((100, 100), np.float32)
    heat[20:40, 50:90] = 1.0
    assert heatmap_box(heat) == (50, 20, 40, 20)


def test_heatmap_box_none_when_cold() -> None:
    assert heatmap_box(np.zeros((10, 10), np.float32)) is None


@pytest.mark.skipif(not WEIGHTS.exists(), reason="crack weights not trained/downloaded")
def test_crack_model_separates_demo_images() -> None:
    from app.pipeline.defects import CrackCheck

    check = CrackCheck(WEIGHTS)
    manifest = pd.read_csv(DEMO / "manifest.csv")
    crack = manifest[manifest.issue_type == "crack"].iloc[0].filename
    clean = manifest[manifest.issue_type == "none"].iloc[0].filename

    hit = check.run(cv2.imread(str(DEMO / "images" / crack)))
    miss = check.run(cv2.imread(str(DEMO / "images" / clean)))

    assert hit.features["crack_prob"] > 0.5 and "Crack detected" in hit.reasons
    assert hit.heatmap is not None and hit.detections
    assert miss.features["crack_prob"] < 0.5 and not miss.reasons
