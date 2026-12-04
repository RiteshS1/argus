"""Extract features for the synthetic seed set and train meta-model v1 per profile.

Run:  uv run python -m scripts.seed_meta

Outputs (both committed, so Docker/HF can retrain without the raw images):
- models/meta/seed_<profile>.csv    features + label for every seed image
- models/meta/<profile>_v1.joblib   the first ("seed") meta-model

The features come from `app.pipeline.analyze`, the exact code the live app
runs, so there is no training/serving skew.
"""

from __future__ import annotations

import json

import cv2
import pandas as pd

from app.config import get_settings
from app.domain import Profile
from app.meta.features import FEATURE_NAMES
from app.meta.train import train_meta
from app.pipeline.analyze import analyze
from app.pipeline.registry import CheckRegistry

settings = get_settings()
META_DIR = settings.models_dir / "meta"


def seed_csv(profile: Profile):
    return META_DIR / f"seed_{profile}.csv"


def extract(registry: CheckRegistry, profile: Profile) -> pd.DataFrame:
    """Run the profile's checks on every seed image → one feature row each."""
    src = settings.data_dir / "synthetic" / profile
    manifest = pd.read_csv(src / "manifest.csv")
    checks = registry.for_profile(profile)
    rows = []
    for i, r in enumerate(manifest.itertuples(), 1):
        features = analyze(cv2.imread(str(src / "images" / r.filename)), checks).features
        rows.append({"filename": r.filename, **features, "label": r.label})
        if i % 100 == 0:
            print(f"  {profile}: {i}/{len(manifest)}")
    return pd.DataFrame(rows)


def main() -> None:
    META_DIR.mkdir(parents=True, exist_ok=True)
    registry = CheckRegistry.load(settings)
    try:
        for profile in Profile:
            df = extract(registry, profile)
            df.to_csv(seed_csv(profile), index=False)
            meta = train_meta(profile, FEATURE_NAMES[profile], df, df["label"])
            meta.save(META_DIR / f"{profile}_v1.joblib")
            print(profile, json.dumps(meta.metrics))
    finally:
        registry.close()


if __name__ == "__main__":
    main()
