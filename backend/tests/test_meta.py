"""Meta-model: training contract, explanations, label mapping and SQL builder."""

import numpy as np
import pandas as pd
import pytest

from app.domain import Decision, Profile
from app.meta.explain import TOP_K, Explainer
from app.meta.features import FEATURE_NAMES, QUALITY, reviewed_features_sql
from app.meta.train import train_meta
from app.pipeline.quality import PORTRAIT_THRESHOLDS, QualityCheck


@pytest.fixture(scope="module")
def toy_data() -> tuple[pd.DataFrame, pd.Series]:
    """300 rows where the label depends on blur_var (plus noise and NaNs)."""
    rng = np.random.default_rng(0)
    features = FEATURE_NAMES[Profile.PORTRAIT]
    X = pd.DataFrame(rng.random((300, len(features))) * 100, columns=features)
    X.loc[::7, "min_ear"] = np.nan  # some images have no face → missing values
    y = pd.Series((X["blur_var"] < 40).astype(int) ^ (rng.random(300) < 0.05))
    return X, y


def test_train_meta_contract(toy_data) -> None:
    X, y = toy_data
    meta = train_meta(Profile.PORTRAIT, list(X.columns), X, y)
    assert set(meta.metrics) == {"lightgbm", "baseline"}
    assert meta.metrics["lightgbm"]["roc_auc"] > 0.8  # learnable signal is found
    assert len(meta.oof_scores) == len(y) == meta.n_train
    probs = meta.predict(X.head(5))
    assert probs.shape == (5,) and ((probs >= 0) & (probs <= 1)).all()


def test_explainer_returns_top_k_sorted(toy_data) -> None:
    X, y = toy_data
    meta = train_meta(Profile.PORTRAIT, list(X.columns), X, y)
    top = Explainer(meta).explain(X.iloc[0].to_dict())
    assert len(top) == TOP_K
    impacts = [abs(t["contribution"]) for t in top]
    assert impacts == sorted(impacts, reverse=True)


def test_decision_labels() -> None:
    assert [d.label for d in Decision] == [1, 0, 1, 0]  # confirmed, false_alert, missed, ok


def test_sql_pivots_every_feature() -> None:
    sql = reviewed_features_sql(Profile.INSPECTION)
    for name in FEATURE_NAMES[Profile.INSPECTION]:
        assert f"AS {name}" in sql


def test_quality_check_matches_schema() -> None:
    img = np.random.default_rng(0).integers(0, 255, (64, 64, 3), dtype=np.uint8)
    assert list(QualityCheck(PORTRAIT_THRESHOLDS).run(img).features) == QUALITY
