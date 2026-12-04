"""Run the real pipeline on the landing-page specimens and export what it saw.

Run:  uv run python -m scripts.hero_specimens <folder with the source photos>

The landing page shows four photos with Argus's view drawn over them. To keep
that honest, nothing is hand-drawn: this script runs the same checks the live
app runs (and the shipped v1 meta-models) and writes, per photo:
- a web-sized greyscale JPEG,
- the face landmarks, detections, measurements, reasons and P(issue) as JSON,
- for the crack photo, the Grad-CAM heatmap as a greyscale PNG.

Output: frontend/public/specimens/ (committed, so the site needs no backend
to render the hero).
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np
import pandas as pd

from app.config import get_settings
from app.domain import Profile
from app.meta.train import MetaModel
from app.pipeline.analyze import analyze
from app.pipeline.faces import LEFT_EYE, RIGHT_EYE, FaceCheck
from app.pipeline.registry import CheckRegistry

settings = get_settings()
OUT = settings.frontend_dir.parent / "public" / "specimens"
WIDTH, HEIGHT = 600, 750  # 4:5 panels: sharp enough for the hero, small enough to load fast
DEMO_CRACK = settings.demo_dir / "inspection" / "images" / "ins_0000.jpg"

# (id, source file, profile). Unsplash photo ids are kept in the file names
# so credits can be traced back (https://unsplash.com/photos/<id>).
SPECIMENS = [
    ("portrait", "h4Lm_WDe_rM.jpg", Profile.PORTRAIT),
    ("cut", "5SB-1YulAaY.jpg", Profile.PORTRAIT),
    ("blur", "_HAZod2kpcM.jpg", Profile.PORTRAIT),
    ("crack", None, Profile.INSPECTION),  # None = the bundled demo photo
]

# A few landmark loops to draw instead of all 478 dots (MediaPipe indices).
# fmt: off
FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
             400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54,
             103, 67, 109]
# fmt: on
LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]


def crop_4x5(image: np.ndarray) -> np.ndarray:
    """Centre-crop to 4:5, then resize. Every panel shares one aspect ratio, so
    overlays drawn in 0–1 coordinates line up with the photo on the page."""
    h, w = image.shape[:2]
    if w / h > WIDTH / HEIGHT:  # too wide: trim the sides
        cw = round(h * WIDTH / HEIGHT)
        image = image[:, (w - cw) // 2 : (w - cw) // 2 + cw]
    else:  # too tall: trim top and bottom
        ch = round(w * HEIGHT / WIDTH)
        image = image[(h - ch) // 2 : (h - ch) // 2 + ch]
    return cv2.resize(image, (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA)


def points(pts: np.ndarray, idx: list[int] | tuple[int, ...] | range) -> list[list[float]]:
    """Selected landmarks as [[x, y], …], rounded to keep the JSON small."""
    return [[round(float(pts[i][0]), 4), round(float(pts[i][1]), 4)] for i in idx]


def clean_features(features: dict[str, float]) -> dict[str, float]:
    """Drop missing values (e.g. eye openness when no face was found): NaN is not valid JSON."""
    return {
        k: round(float(v), 3) for k, v in features.items() if v is not None and not math.isnan(v)
    }


def box_json(d, w: int, h: int) -> dict:
    """A detection in 0–1 coordinates, so it scales with the image on the page."""
    x, y, bw, bh = d.box
    return {
        "kind": d.kind,
        "x": x / w,
        "y": y / h,
        "w": bw / w,
        "h": bh / h,
        "label": d.label,
        "confidence": round(float(d.confidence), 3),
    }


def main(src_dir: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    registry = CheckRegistry.load(settings)
    face_check = next(c for c in registry.for_profile(Profile.PORTRAIT) if isinstance(c, FaceCheck))
    metas = {p: MetaModel.load(settings.meta_dir / f"{p}_v1.joblib") for p in Profile}

    manifest = []
    for sid, filename, profile in SPECIMENS:
        image = crop_4x5(cv2.imread(str(src_dir / filename if filename else DEMO_CRACK)))
        h, w = image.shape[:2]
        result = analyze(image, registry.for_profile(profile))
        meta = metas[profile]
        row = pd.DataFrame([result.features]).reindex(columns=meta.features).astype(float)
        score = float(meta.predict(row)[0])

        grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        cv2.imwrite(str(OUT / f"{sid}.jpg"), grey, [cv2.IMWRITE_JPEG_QUALITY, 82])

        spec: dict = {
            "id": sid,
            "src": f"/specimens/{sid}.jpg",
            "width": w,
            "height": h,
            "profile": str(profile),
            "score": round(score, 3),
            "flagged": score >= 0.5,  # the v1 models ship with threshold 0.5
            "reasons": result.reasons,
            "features": clean_features(result.features),
            "boxes": [box_json(d, w, h) for d in result.detections],
            "landmarks": {},
        }
        if profile == Profile.PORTRAIT:
            faces = face_check.detect(image)
            if faces:
                pts = faces[0][0]
                spec["landmarks"] = {
                    "oval": points(pts, FACE_OVAL),
                    "lips": points(pts, LIPS),
                    "rightEye": points(pts, RIGHT_EYE),
                    "leftEye": points(pts, LEFT_EYE),
                    # Every 4th point: enough to read as a mesh without clutter.
                    "mesh": points(pts, range(0, len(pts), 4)),
                }
        if result.heatmap is not None:
            cam = (np.clip(result.heatmap, 0, 1) * 255).astype(np.uint8)
            cv2.imwrite(str(OUT / f"{sid}-cam.png"), cam)
            spec["heatmap"] = f"/specimens/{sid}-cam.png"
        manifest.append(spec)
        print(f"{sid:9s} P(issue)={score:.2f} reasons={result.reasons}")

    (OUT / "specimens.json").write_text(json.dumps(manifest, separators=(",", ":")))
    registry.close()


if __name__ == "__main__":
    main(Path(sys.argv[1]))
