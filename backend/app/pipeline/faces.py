"""Face check for portraits: missing faces, closed eyes, faces cut off by the frame.

Uses MediaPipe Face Landmarker, a small neural network that returns 478 3-D
landmarks per face plus 52 "blendshape" scores (facial expression
coefficients such as `eyeBlinkLeft`).

Two independent eyes-closed signals are computed:
- **EAR (Eye Aspect Ratio)**, a geometric formula from the landmarks:
  eye height / eye width. Open eyes ≈ 0.25–0.35; closed eyes drop below ≈ 0.15.
- **Blink blendshape**, the network's own learned 0–1 blink score.
The meta-model receives both and learns how much to trust each.

Missing values are NaN (e.g. no face → no EAR). LightGBM handles NaN
natively; the logistic-regression baseline imputes them (see meta/train.py).
"""

from __future__ import annotations

import math
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

from app.pipeline.base import CheckResult, Detection, Image

MAX_FACES = 4

# Landmark indices of the 6 EAR points per eye in MediaPipe's 478-point mesh,
# ordered p1..p6: outer corner, two upper-lid points, inner corner, two lower-lid points.
RIGHT_EYE = (33, 160, 158, 133, 153, 144)
LEFT_EYE = (362, 385, 387, 263, 373, 380)

EAR_CLOSED = 0.15  # below → eyes closed (geometric rule; 0.18 over-fired on squints in LFW)
BLINK_CLOSED = 0.5  # blendshape score above → eyes closed (learned rule)
EDGE_MARGIN = 0.01  # landmarks within 1% of the border count as "at the edge"
CUT_FRACTION = 0.05  # >5% of a face's landmarks at/over the edge → face cut off

NAN = float("nan")


def eye_aspect_ratio(pts: np.ndarray) -> float:
    """EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|)  (Soukupová & Čech, 2016).

    The numerator is the two vertical lid distances, the denominator the
    horizontal eye width. Dividing by the width makes the ratio independent
    of face size and distance from the camera.
    """
    p1, p2, p3, p4, p5, p6 = pts
    vertical = np.linalg.norm(p2 - p6) + np.linalg.norm(p3 - p5)
    horizontal = 2.0 * np.linalg.norm(p1 - p4)
    return float(vertical / horizontal) if horizontal > 0 else NAN


class FaceCheck:
    """Detect faces and measure eye openness and framing."""

    name = "faces"

    def __init__(self, model_path: Path) -> None:
        options = vision.FaceLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            running_mode=vision.RunningMode.IMAGE,  # independent still images, not video
            num_faces=MAX_FACES,
            output_face_blendshapes=True,
        )
        # Loading the network is slow (~100 ms), so it happens once, here.
        self._landmarker = vision.FaceLandmarker.create_from_options(options)

    def close(self) -> None:
        """Release the native MediaPipe resources (called at app shutdown)."""
        self._landmarker.close()

    def detect(self, image: Image) -> list[tuple[np.ndarray, dict[str, float]]]:
        """Per face: 478 normalised (x, y) landmarks and the blendshape scores.

        Normalised (0–1) coordinates can fall outside [0, 1] when a face is cut
        off, because the model extrapolates the hidden part. Public so offline
        tools (scripts/hero_specimens.py) reuse the exact same detection.
        """
        # MediaPipe expects RGB; OpenCV decodes as BGR.
        rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        result = self._landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        pairs = zip(result.face_landmarks, result.face_blendshapes, strict=True)
        return [
            (np.array([(p.x, p.y) for p in landmarks]), {c.category_name: c.score for c in shapes})
            for landmarks, shapes in pairs
        ]

    def run(self, image: Image) -> CheckResult:
        h, w = image.shape[:2]
        faces = []
        for norm, scores in self.detect(image):
            px = norm * (w, h)  # pixel coordinates, so EAR uses true proportions

            ear = (eye_aspect_ratio(px[list(RIGHT_EYE)]) + eye_aspect_ratio(px[list(LEFT_EYE)])) / 2
            blink = (scores["eyeBlinkLeft"] + scores["eyeBlinkRight"]) / 2

            at_edge = (norm < EDGE_MARGIN) | (norm > 1 - EDGE_MARGIN)
            cut = float(at_edge.any(axis=1).mean())  # share of landmarks touching the border

            x0, y0 = np.clip(px.min(axis=0), 0, (w, h)).astype(int)
            x1, y1 = np.clip(px.max(axis=0), 0, (w, h)).astype(int)
            faces.append(
                {"ear": ear, "blink": blink, "cut": cut, "box": (x0, y0, x1 - x0, y1 - y0)}
            )

        return self._summarise(faces, w, h)

    def _summarise(self, faces: list[dict], w: int, h: int) -> CheckResult:
        """Reduce per-face measurements to image-level features and reasons."""
        if not faces:
            features = {
                "face_count": 0.0,
                "face_area": 0.0,
                "face_offset": NAN,
                "min_ear": NAN,
                "max_blink": NAN,
                "max_face_cut": NAN,
            }
            return CheckResult(self.name, features, reasons=["No face detected"])

        main = max(faces, key=lambda f: f["box"][2] * f["box"][3])  # largest face = subject
        bx, by, bw, bh = main["box"]
        # Distance of the subject's centre from the image centre, 0 (centred) … ~0.7 (corner).
        offset = math.hypot((bx + bw / 2) / w - 0.5, (by + bh / 2) / h - 0.5)

        features = {
            "face_count": float(len(faces)),
            "face_area": bw * bh / (w * h),
            "face_offset": offset,
            "min_ear": min(f["ear"] for f in faces),
            "max_blink": max(f["blink"] for f in faces),
            "max_face_cut": max(f["cut"] for f in faces),
        }

        reasons = []
        if features["min_ear"] < EAR_CLOSED or features["max_blink"] > BLINK_CLOSED:
            reasons.append("Eyes closed")
        if features["max_face_cut"] > CUT_FRACTION:
            reasons.append("Face cut off")

        detections = [
            Detection(
                kind="face",
                box=tuple(int(v) for v in f["box"]),
                label="eyes closed" if f["blink"] > BLINK_CLOSED else "face",
                confidence=1.0 - f["cut"],
            )
            for f in faces
        ]
        return CheckResult(self.name, features, reasons=reasons, detections=detections)
