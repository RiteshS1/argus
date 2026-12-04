"""Fine-tune MobileNetV3-small to classify concrete images as crack / no-crack.

Run:  uv run python -m scripts.train_crack

Data splits (no image appears in more than one):
- train / val: a sample of the hash-based "train" split (85% / 15%)
- test:        the entire "holdout" split, never seen during training or
               model selection, so the reported metrics are honest.

Outputs: models/crack_mobilenetv3.pt (weights) and models/crack_report.json.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import cv2
import numpy as np
import torch
from sklearn.metrics import (
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision.transforms import v2 as T

from app.config import get_settings
from app.pipeline.defects import (
    CRACK_THRESHOLD,
    IMAGENET_MEAN,
    IMAGENET_STD,
    INPUT_SIZE,
    build_model,
    eval_transform,
    pick_device,
)
from scripts import degrade
from scripts.datasets import crack_images
from scripts.make_synthetic import INSPECTION_SIZE

settings = get_settings()
WEIGHTS_PATH = settings.models_dir / "crack_mobilenetv3.pt"
REPORT_PATH = settings.models_dir / "crack_report.json"

PER_CLASS = 3000  # training images per class (of ~18k available): plenty for fine-tuning
VAL_FRACTION = 0.15
EPOCHS = 3
BATCH_SIZE = 64
LEARNING_RATE = 1e-3
STAMP_PROBABILITY = 0.5  # app images carry a timestamp, so training images often should too


def train_transform() -> T.Compose:
    """Augmentation: random flips/blur/colour shifts make the model robust and
    effectively multiply the dataset. Cracks look like cracks upside down."""
    return T.Compose(
        [
            T.ToImage(),
            T.RandomHorizontalFlip(),
            T.RandomVerticalFlip(),
            T.RandomApply([T.GaussianBlur(kernel_size=5, sigma=(0.1, 2.0))], p=0.2),
            T.ColorJitter(brightness=0.3, contrast=0.3),
            T.Resize((INPUT_SIZE, INPUT_SIZE), antialias=True),
            T.ToDtype(torch.float32, scale=True),
            T.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )


class CrackDataset(Dataset):
    """(image, label) pairs. Images are prepared exactly like the app's inspection
    images: upscaled to INSPECTION_SIZE and (sometimes) stamped with a timestamp."""

    def __init__(self, items: list[tuple[Path, int]], transform: T.Compose, augment: bool):
        self.items, self.transform, self.augment = items, transform, augment

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, i: int) -> tuple[torch.Tensor, torch.Tensor]:
        path, label = self.items[i]
        img = cv2.resize(cv2.imread(str(path)), (INSPECTION_SIZE, INSPECTION_SIZE))
        if self.augment and np.random.random() < STAMP_PROBABILITY:
            img = degrade.stamp_timestamp(img, "2026-01-01 12:00:00 CAM-01")
        rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        return self.transform(rgb), torch.tensor([float(label)])


def labelled(split: str) -> list[tuple[Path, int]]:
    """All images of a split as (path, label) with label 1 = crack."""
    return [(p, 1) for p in crack_images("Positive", split)] + [
        (p, 0) for p in crack_images("Negative", split)
    ]


def sample_train_val(rng: np.random.Generator) -> tuple[list, list]:
    """PER_CLASS images per class from the train split, divided into train/val."""
    chosen = []
    for label_name, label in (("Positive", 1), ("Negative", 0)):
        files = crack_images(label_name, "train")
        picks = rng.choice(len(files), size=PER_CLASS, replace=False)
        chosen += [(files[i], label) for i in picks]
    rng.shuffle(chosen)
    n_val = int(len(chosen) * VAL_FRACTION)
    return chosen[n_val:], chosen[:n_val]


@torch.no_grad()
def predict(model: nn.Module, loader: DataLoader, device: torch.device) -> tuple:
    """Return (true labels, predicted probabilities, mean loss) for a loader."""
    model.eval()
    loss_fn = nn.BCEWithLogitsLoss(reduction="sum")
    ys, ps, total = [], [], 0.0
    for x, y in loader:
        logits = model(x.to(device))
        total += loss_fn(logits, y.to(device)).item()
        ys.append(y.squeeze(1).numpy())
        ps.append(torch.sigmoid(logits).squeeze(1).cpu().numpy())
    return np.concatenate(ys), np.concatenate(ps), total / len(loader.dataset)


def main() -> None:
    torch.manual_seed(0)
    rng = np.random.default_rng(0)
    device = pick_device()
    train_items, val_items = sample_train_val(rng)
    test_items = labelled("holdout")
    print(f"device={device} train={len(train_items)} val={len(val_items)} test={len(test_items)}")

    loader_kwargs = {"batch_size": BATCH_SIZE, "num_workers": 4, "persistent_workers": True}
    train_dl = DataLoader(
        CrackDataset(train_items, train_transform(), augment=True), shuffle=True, **loader_kwargs
    )
    val_dl = DataLoader(CrackDataset(val_items, eval_transform(), augment=False), **loader_kwargs)
    test_dl = DataLoader(CrackDataset(test_items, eval_transform(), augment=False), **loader_kwargs)

    model = build_model(pretrained=True).to(device)
    # BCEWithLogitsLoss = sigmoid + binary cross-entropy in one numerically stable op.
    loss_fn = nn.BCEWithLogitsLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=LEARNING_RATE)
    # Cosine schedule: start at LEARNING_RATE and glide smoothly toward 0.
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS * len(train_dl))

    best_val = float("inf")
    for epoch in range(1, EPOCHS + 1):
        model.train()  # enables dropout + batch-norm updates
        start = time.time()
        for x, y in train_dl:
            optimizer.zero_grad()  # gradients accumulate by default, so clear them
            loss = loss_fn(model(x.to(device)), y.to(device))
            loss.backward()  # back-propagation: compute ∂loss/∂weight for every weight
            optimizer.step()  # gradient-descent update
            scheduler.step()
        _, _, val_loss = predict(model, val_dl, device)
        print(f"epoch {epoch}: val_loss={val_loss:.4f} ({time.time() - start:.0f}s)")
        if val_loss < best_val:  # keep only the best epoch (early-stopping style)
            best_val = val_loss
            WEIGHTS_PATH.parent.mkdir(parents=True, exist_ok=True)
            torch.save(model.state_dict(), WEIGHTS_PATH)

    # Final, honest evaluation on the untouched holdout split.
    model.load_state_dict(torch.load(WEIGHTS_PATH, map_location=device))
    y_true, y_prob, _ = predict(model, test_dl, device)
    y_pred = (y_prob >= CRACK_THRESHOLD).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    report = {
        "test_images": len(y_true),
        "threshold": CRACK_THRESHOLD,
        "precision": round(float(precision_score(y_true, y_pred)), 4),
        "recall": round(float(recall_score(y_true, y_pred)), 4),
        "f1": round(float(f1_score(y_true, y_pred)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "confusion": {"tp": int(tp), "fp": int(fp), "fn": int(fn), "tn": int(tn)},
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
