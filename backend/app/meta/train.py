"""Train the meta-model: "given all CV features, does this image have a real issue?"

Why a *meta*-model on top of the rule thresholds? Each rule looks at one
number in isolation ("blur_var < 7"). The real signal is in combinations:
noise inflates sharpness, a dark image has fewer landmarks, a stamp can
look like text noise. A gradient-boosted tree ensemble (LightGBM) learns
those interactions from labelled examples, and keeps improving as reviewers
add labels.

We always train a simple **baseline** next to it (logistic regression). If
LightGBM can't beat the baseline under the same cross-validation, the extra
complexity isn't worth it. That comparison is the honest way to justify a
model choice.

Evaluation uses **stratified 5-fold cross-validation** with out-of-fold (OOF)
predictions: every image is scored by a model that never saw it during
training, and each fold keeps the same issue/OK ratio. The OOF scores
also power the Metrics Lab's precision/recall curves.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler

from app.domain import Profile

N_FOLDS = 5
RANDOM_STATE = 42
HUMAN_LABEL_WEIGHT = 3.0  # a reviewer's label counts 3× a synthetic seed label


def make_lightgbm() -> LGBMClassifier:
    """Small, regularised boosted trees: a few hundred rows don't need a big model."""
    return LGBMClassifier(
        n_estimators=300,
        learning_rate=0.03,
        num_leaves=15,  # max leaves per tree: caps model complexity
        min_child_samples=10,  # each leaf needs ≥10 rows: prevents memorising single rows
        subsample=0.8,  # each tree sees a random 80% of rows…
        subsample_freq=1,
        colsample_bytree=0.8,  # …and 80% of features (both reduce overfitting)
        reg_lambda=1.0,  # L2 penalty on leaf values
        random_state=RANDOM_STATE,
        # Single-threaded on purpose: LightGBM and PyTorch ship different
        # OpenMP runtimes, and two active OpenMP thread pools in one process
        # segfault on macOS. On ≤ a few thousand rows one thread takes
        # milliseconds, and it also makes training fully deterministic.
        n_jobs=1,
        verbose=-1,
    )


def make_baseline():
    """Logistic regression needs prep that trees don't:
    - impute NaNs (trees route NaN natively) and add "was missing" indicator columns,
    - log1p: tame heavy-tailed features like blur_var (0 … 3000),
    - standardise so one weight scale fits all features.
    """
    return make_pipeline(
        SimpleImputer(strategy="median", add_indicator=True),
        FunctionTransformer(np.log1p),
        StandardScaler(),
        LogisticRegression(max_iter=2000),
    )


def summarise(y: np.ndarray, scores: np.ndarray) -> dict[str, float]:
    """Threshold-free metrics, where higher is better (except Brier).

    - ROC-AUC: chance that a random issue scores above a random OK image.
    - Average precision: area under the precision-recall curve; more honest
      than AUC when issues are rare.
    - Brier: mean squared error of the probabilities (calibration quality).
    """
    return {
        "roc_auc": round(float(roc_auc_score(y, scores)), 4),
        "avg_precision": round(float(average_precision_score(y, scores)), 4),
        "brier": round(float(brier_score_loss(y, scores)), 4),
    }


@dataclass
class MetaModel:
    """Everything needed to score, explain and audit one trained meta-model."""

    profile: Profile
    features: list[str]
    model: LGBMClassifier
    metrics: dict[str, dict[str, float]]  # {"lightgbm": {...}, "baseline": {...}}
    oof_scores: list[float]  # out-of-fold P(issue) per training row
    oof_labels: list[int]
    n_train: int
    n_human: int
    trained_at: str = field(default_factory=lambda: datetime.now(UTC).isoformat())

    def predict(self, rows: pd.DataFrame) -> np.ndarray:
        """P(issue) for each row; columns are re-ordered to the training order."""
        return self.model.predict_proba(rows[self.features])[:, 1]

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, path)

    @staticmethod
    def load(path: Path) -> MetaModel:
        return joblib.load(path)


def train_meta(
    profile: Profile,
    features: list[str],
    X: pd.DataFrame,
    y: pd.Series,
    is_human: pd.Series | None = None,
) -> MetaModel:
    """Cross-validate LightGBM vs. baseline, then fit LightGBM on all rows."""
    X, y = X[features], y.astype(int).to_numpy()
    human = is_human.to_numpy(bool) if is_human is not None else np.zeros(len(y), bool)
    weights = np.where(human, HUMAN_LABEL_WEIGHT, 1.0)

    cv = StratifiedKFold(n_splits=N_FOLDS, shuffle=True, random_state=RANDOM_STATE)
    lgbm_oof = cross_val_predict(
        make_lightgbm(), X, y, cv=cv, method="predict_proba", params={"sample_weight": weights}
    )[:, 1]
    base_oof = cross_val_predict(make_baseline(), X, y, cv=cv, method="predict_proba")[:, 1]

    final = make_lightgbm().fit(X, y, sample_weight=weights)
    return MetaModel(
        profile=profile,
        features=features,
        model=final,
        metrics={"lightgbm": summarise(y, lgbm_oof), "baseline": summarise(y, base_oof)},
        oof_scores=[round(float(s), 4) for s in lgbm_oof],
        oof_labels=[int(v) for v in y],
        n_train=len(y),
        n_human=int(human.sum()),
    )
