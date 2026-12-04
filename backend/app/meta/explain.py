"""Per-image explanations: "why did the model give this image 0.87?"

SHAP (SHapley Additive exPlanations) splits a prediction into one
contribution per feature, based on Shapley values from game theory: each
feature is a "player", and the payout (the prediction) is shared fairly by
averaging each feature's marginal effect over all orders of adding features.

For tree ensembles, the TreeSHAP algorithm computes these values exactly
and quickly by walking the trees. LightGBM implements TreeSHAP natively:
`predict(..., pred_contrib=True)` returns one column per feature plus a final
bias column, in **log-odds** units, and they satisfy

    bias + Σ contributions = the model's raw (log-odds) output

so they add up exactly: positive pushes toward "issue", negative toward "OK".

(We call LightGBM's built-in TreeSHAP rather than the `shap` package: the
package's extension crashed alongside PyTorch's OpenMP runtime on macOS,
and the built-in path computes the same exact values with one dependency fewer.)
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from app.meta.train import MetaModel

TOP_K = 6  # show the 6 most influential features in the UI


class Explainer:
    """Turns one image's features into its top-K SHAP contributions."""

    def __init__(self, meta: MetaModel) -> None:
        self._meta = meta

    def explain(self, features: dict[str, float]) -> list[dict[str, float | str | None]]:
        """Top-K feature contributions for one image, largest |impact| first."""
        row = pd.DataFrame([features]).reindex(columns=self._meta.features).astype(float)
        # Shape (1, n_features + 1): the last column is the bias (expected value).
        contrib = self._meta.model.predict(row, pred_contrib=True, num_threads=1)[0][:-1]
        order = np.argsort(-np.abs(contrib))[:TOP_K]
        return [
            {
                "feature": self._meta.features[i],
                "value": None if pd.isna(row.iloc[0, i]) else round(float(row.iloc[0, i]), 4),
                "contribution": round(float(contrib[i]), 4),
            }
            for i in order
        ]
