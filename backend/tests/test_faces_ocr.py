"""Pure helpers of the face and OCR checks, plus model-backed smoke tests.

The model-backed tests are skipped when the weights haven't been downloaded
(run `uv run python -m scripts.download_data`), so the fast unit tests
always run.
"""

from pathlib import Path

import cv2
import numpy as np
import pytest

from app.config import get_settings
from app.pipeline.faces import eye_aspect_ratio
from app.pipeline.ocr import find_timestamp, quad_to_box

DEMO = Path(__file__).resolve().parents[1] / "assets" / "demo"
LANDMARKER = get_settings().models_dir / "face_landmarker.task"


def test_ear_open_vs_closed() -> None:
    # p1..p6 around an eye 30 px wide: open lids 10 px apart, closed 2 px.
    open_eye = np.array([[0, 0], [10, -5], [20, -5], [30, 0], [20, 5], [10, 5]], float)
    closed_eye = open_eye * [1, 0.2]
    assert eye_aspect_ratio(open_eye) == pytest.approx(10 / 30)
    assert eye_aspect_ratio(closed_eye) < 0.15


@pytest.mark.parametrize(
    "text",
    ["2026-10-23 09:00:34 CAM-04", "2026-07-30.22*40.43 CAM-02", "2026-03-2423.06.26 CAM-03"],
)
def test_timestamp_tolerates_ocr_noise(text: str) -> None:
    assert find_timestamp(text)


@pytest.mark.parametrize("text", ["CAM-04", "2026-13-45", "hello world"])
def test_timestamp_rejects_non_dates(text: str) -> None:
    assert not find_timestamp(text)


def test_quad_to_box() -> None:
    assert quad_to_box([[10, 20], [50, 20], [50, 30], [10, 30]]) == (10, 20, 40, 10)


@pytest.mark.skipif(not LANDMARKER.exists(), reason="face landmarker not downloaded")
def test_face_check_finds_a_face() -> None:
    from app.pipeline.faces import FaceCheck

    check = FaceCheck(LANDMARKER)
    try:
        img = cv2.imread(str(DEMO / "portrait" / "images" / "por_0000.jpg"))
        result = check.run(img)
        assert result.features.keys() >= {"face_count", "min_ear", "max_blink"}
    finally:
        check.close()
