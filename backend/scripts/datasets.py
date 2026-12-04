"""Listing the raw datasets plus a deterministic train/holdout split.

Why a *hash-based* split? The crack classifier trains on one part of the crack
dataset, while the synthetic seed set and the demo batches use a disjoint
"holdout" part. If the same image appeared in both, the meta-model would see
unrealistically confident crack scores (**data leakage**). Hashing the file
name gives the same split on every machine and every run, with no split file
to keep in sync.
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Literal

from scripts.download_data import CRACK_DIR, LFW_DIR

Split = Literal["train", "holdout"]

# 1 in 10 images goes to the holdout pool (≈4k crack images, ≈1.3k faces).
HOLDOUT_EVERY = 10


def split_of(path: Path) -> Split:
    """Assign a file to 'train' or 'holdout' from a stable hash of its name."""
    bucket = int(hashlib.md5(path.name.encode()).hexdigest(), 16) % HOLDOUT_EVERY
    return "holdout" if bucket == 0 else "train"


def crack_images(label: Literal["Positive", "Negative"], split: Split) -> list[Path]:
    """Sorted crack-dataset images for one class and split (sorting = determinism)."""
    return sorted(p for p in (CRACK_DIR / label).glob("*.jpg") if split_of(p) == split)


def face_images(split: Split) -> list[Path]:
    """Sorted LFW portrait images for one split."""
    return sorted(p for p in LFW_DIR.glob("*/*.jpg") if split_of(p) == split)
