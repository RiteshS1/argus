"""Build the labelled synthetic seed set and the demo batches.

Run:  uv run python -m scripts.make_synthetic

Why synthetic data? A human-in-the-loop model starts with *no* reviewer
labels (the cold-start problem). We take clean images, damage some of them
on purpose with a known severity, and so know the ground truth for each one.
That seed set trains the first meta-model (P5) and lets us measure
precision/recall honestly from day one.

Output
- data/synthetic/<profile>/images/*.jpg + manifest.csv   (seed set, ~500 per profile)
- backend/assets/demo/<profile>/*.jpg                      (small demo batches, committed)

Labels: an image "has an issue" (label 1) when its severity ≥ ISSUE_SEVERITY.
Mild degradations below that line are labelled OK on purpose. These
borderline cases, plus a little label noise that mimics reviewers
disagreeing, keep the learning problem realistic.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np
import pandas as pd

from app.config import get_settings
from scripts import degrade
from scripts.datasets import crack_images, face_images

settings = get_settings()

ISSUE_SEVERITY = 0.5  # severity at/above which a degradation counts as a real issue
LABEL_NOISE = 0.05  # 5% of labels flipped: real reviewers disagree sometimes
MIN_SEVERITY = 0.05  # degradations are sampled from [MIN_SEVERITY, 1.0]
INSPECTION_SIZE = 448  # crack images are 227 px; upscale so the stamp text is OCR-able

SEED_PER_PROFILE = 500
DEMO_PER_PROFILE = 24
DEMO_DIR = Path(__file__).resolve().parents[1] / "assets" / "demo"

# Share of each issue type in a generated batch (each mix sums to 1.0).
PORTRAIT_MIX = {
    "none": 0.40,
    "blur": 0.15,
    "motion_blur": 0.10,
    "dark": 0.10,
    "bright": 0.10,
    "noise": 0.05,
    "cut_off": 0.10,
}
INSPECTION_MIX = {
    "none": 0.30,
    "crack": 0.30,
    "blur": 0.12,
    "dark": 0.08,
    "bright": 0.05,
    "noise": 0.05,
    "missing_stamp": 0.10,
}

Degrader = Callable[[np.ndarray, float, np.random.Generator], np.ndarray]

# Registry: issue type → function(img, severity, rng). Adding a new issue type
# means adding one line here; the generator loop never changes (Open/Closed).
DEGRADERS: dict[str, Degrader] = {
    "blur": lambda img, s, rng: degrade.gaussian_blur(img, s),
    "motion_blur": degrade.motion_blur,
    "dark": lambda img, s, rng: degrade.underexpose(img, s),
    "bright": lambda img, s, rng: degrade.overexpose(img, s),
    "noise": degrade.add_noise,
    "cut_off": degrade.cut_off,
}


def random_timestamp(rng: np.random.Generator) -> str:
    """A plausible camera stamp like '2026-11-28 14:32:07 CAM-03'."""
    moment = datetime(2026, 1, 1) + timedelta(seconds=int(rng.integers(0, 330 * 24 * 3600)))
    return f"{moment:%Y-%m-%d %H:%M:%S} CAM-{rng.integers(1, 13):02d}"


def make_one(
    profile: str, issue: str, src: Path, rng: np.random.Generator
) -> tuple[np.ndarray, float]:
    """Load one source image and apply `issue`; return (image, severity)."""
    img = cv2.imread(str(src))
    if profile == "inspection":
        img = cv2.resize(img, (INSPECTION_SIZE, INSPECTION_SIZE), interpolation=cv2.INTER_CUBIC)

    if issue in ("none", "crack", "missing_stamp"):
        # These issues are categorical: present (severity 1) or not (0).
        severity = 0.0 if issue == "none" else 1.0
    else:
        severity = float(rng.uniform(MIN_SEVERITY, 1.0))
        img = DEGRADERS[issue](img, severity, rng)

    # Inspection photos carry a timestamp stamp, unless the issue is that it's missing.
    # The stamp is burned in *after* degradation, as a real camera would do it.
    if profile == "inspection" and issue != "missing_stamp":
        img = degrade.stamp_timestamp(img, random_timestamp(rng))
    return img, severity


def generate(
    profile: str,
    pools: dict[str, list[Path]],
    n: int,
    out_dir: Path,
    rng: np.random.Generator,
) -> pd.DataFrame:
    """Generate `n` images for one profile and write them + a manifest to `out_dir`.

    `pools` maps a source kind ('clean', 'crack') to candidate files. Each pool
    is consumed without repetition, so no source image is used twice.
    """
    mix = PORTRAIT_MIX if profile == "portrait" else INSPECTION_MIX
    issues = rng.choice(list(mix), size=n, p=list(mix.values()))
    cursors = {kind: iter(rng.permutation(files)) for kind, files in pools.items()}

    images_dir = out_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)
    rows = []
    for i, issue in enumerate(issues):
        src = next(cursors["crack" if issue == "crack" else "clean"])
        img, severity = make_one(profile, str(issue), Path(src), rng)

        # Neutral file names: the label must never leak into the filename.
        filename = f"{profile[:3]}_{i:04d}.jpg"
        cv2.imwrite(str(images_dir / filename), img, [cv2.IMWRITE_JPEG_QUALITY, 92])

        true_label = int(severity >= ISSUE_SEVERITY)
        noisy = rng.random() < LABEL_NOISE
        rows.append(
            {
                "filename": filename,
                "profile": profile,
                "issue_type": issue,
                "severity": round(severity, 3),
                "true_label": true_label,
                "label": 1 - true_label if noisy else true_label,
            }
        )

    manifest = pd.DataFrame(rows)
    manifest.to_csv(out_dir / "manifest.csv", index=False)
    return manifest


def source_pools(profile: str, rng: np.random.Generator) -> tuple[dict, dict]:
    """Split the holdout images into disjoint seed and demo pools."""

    def halves(files: list[Path]) -> tuple[list[Path], list[Path]]:
        shuffled = list(rng.permutation(files))
        cut = int(len(shuffled) * 0.85)  # most for the seed set, the rest for demos
        return shuffled[:cut], shuffled[cut:]

    if profile == "portrait":
        seed_clean, demo_clean = halves(face_images("holdout"))
        return {"clean": seed_clean}, {"clean": demo_clean}
    seed_clean, demo_clean = halves(crack_images("Negative", "holdout"))
    seed_crack, demo_crack = halves(crack_images("Positive", "holdout"))
    return (
        {"clean": seed_clean, "crack": seed_crack},
        {"clean": demo_clean, "crack": demo_crack},
    )


def main() -> None:
    rng = np.random.default_rng(42)  # fixed seed → identical output on every run
    for profile in ("portrait", "inspection"):
        seed_pools, demo_pools = source_pools(profile, rng)
        seed = generate(
            profile, seed_pools, SEED_PER_PROFILE, settings.data_dir / "synthetic" / profile, rng
        )
        generate(profile, demo_pools, DEMO_PER_PROFILE, DEMO_DIR / profile, rng)
        print(
            f"{profile:<10} seed={len(seed)}  issue rate={seed.label.mean():.0%}  "
            f"borderline (0.35–0.65)={seed.severity.between(0.35, 0.65).mean():.0%}"
        )


if __name__ == "__main__":
    main()
