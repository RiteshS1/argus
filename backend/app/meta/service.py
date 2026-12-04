"""MetaService: the one owner of meta-model state (active version per profile).

Responsibilities
- bootstrap: register the shipped seed models (v1) on first start;
- score / explain one image with the active model;
- retrain: seed rows + reviewer-labelled rows → a new version, activated;
- thresholds and the data behind the Metrics Lab.

Scoring runs on the runner thread while retraining runs on a request thread,
so swapping the active model is guarded by a lock: a batch is scored either
fully by the old model or by the new one, never by a half-loaded one.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass

import pandas as pd
from sqlalchemy import Engine, text
from sqlmodel import Session, select

from app.config import Settings
from app.domain import Decision, Profile
from app.meta.explain import Explainer
from app.meta.features import FEATURE_NAMES, reviewed_features_sql
from app.meta.train import MetaModel, train_meta
from app.models import Batch, ImageRecord, ModelVersion, Review


@dataclass
class Loaded:
    """An active model version, its loaded model and its explainer."""

    version: ModelVersion
    meta: MetaModel
    explainer: Explainer


class MetaService:
    def __init__(self, engine: Engine, settings: Settings) -> None:
        self._engine = engine
        self._settings = settings
        self._lock = threading.Lock()
        self._active: dict[Profile, Loaded] = {}

    # ── lifecycle ────────────────────────────────────────────────────────
    def bootstrap(self) -> None:
        """Register shipped v1 models if the DB has none, then load active ones."""
        with Session(self._engine) as s:
            for profile in Profile:
                exists = s.exec(select(ModelVersion).where(ModelVersion.profile == profile)).first()
                if not exists:
                    rel = f"{profile}_v1.joblib"
                    meta = MetaModel.load(self._settings.meta_dir / rel)
                    s.add(self._version_row(profile, 1, rel, meta, threshold=0.5, active=True))
            s.commit()
            for profile in Profile:
                self._load_active(s, profile)

    def _load_active(self, s: Session, profile: Profile) -> None:
        row = s.exec(
            select(ModelVersion).where(ModelVersion.profile == profile, ModelVersion.is_active)
        ).one()
        meta = MetaModel.load(self._settings.meta_dir / row.path)
        s.expunge(row)  # detach so the object stays usable after the session closes
        with self._lock:
            self._active[profile] = Loaded(row, meta, Explainer(meta))

    @staticmethod
    def _version_row(
        profile: Profile, version: int, path: str, meta: MetaModel, threshold: float, active: bool
    ) -> ModelVersion:
        return ModelVersion(
            profile=profile,
            version=version,
            path=path,
            threshold=threshold,
            is_active=active,
            n_train=meta.n_train,
            n_human=meta.n_human,
            metrics=meta.metrics,
        )

    # ── inference ────────────────────────────────────────────────────────
    def score(self, profile: Profile, features: dict[str, float]) -> tuple[float, bool, int]:
        """Return (P(issue), flagged?, model version id) for one image."""
        with self._lock:
            loaded = self._active[profile]
        row = pd.DataFrame([features]).reindex(columns=loaded.meta.features).astype(float)
        score = float(loaded.meta.predict(row)[0])
        return score, score >= loaded.version.threshold, loaded.version.id

    def explain(self, profile: Profile, features: dict[str, float]) -> list[dict]:
        with self._lock:
            loaded = self._active[profile]
        return loaded.explainer.explain(features)

    def active(self, profile: Profile) -> ModelVersion:
        with self._lock:
            return self._active[profile].version

    # ── human-in-the-loop ────────────────────────────────────────────────
    def reviewed_rows(self, s: Session, profile: Profile) -> pd.DataFrame:
        """Wide feature table of every reviewed image (the SQL pivot), with labels."""
        result = s.connection().execute(
            text(reviewed_features_sql(profile)), {"profile": profile.value}
        )
        df = pd.DataFrame(result.fetchall(), columns=list(result.keys()))
        df["label"] = [Decision(d).label for d in df["decision"]]
        return df

    def retrain(self, profile: Profile) -> ModelVersion:
        """Train on seed + reviewed rows, save as the next version, activate it."""
        features = FEATURE_NAMES[profile]
        seed = pd.read_csv(self._settings.meta_dir / f"seed_{profile}.csv")
        seed["is_human"] = False

        with Session(self._engine) as s:
            human = self.reviewed_rows(s, profile)
            human["is_human"] = True
            data = pd.concat([seed, human], ignore_index=True)
            # SQL NULLs arrive as Python None (object dtype); make them NaN floats.
            data[features] = data[features].apply(pd.to_numeric, errors="coerce")

            meta = train_meta(profile, features, data[features], data["label"], data["is_human"])

            current = s.exec(
                select(ModelVersion).where(ModelVersion.profile == profile, ModelVersion.is_active)
            ).one()
            version = self._next_version(s, profile)
            rel = f"{profile}_v{version}.joblib"
            meta.save(self._settings.meta_dir / rel)

            current.is_active = False  # exactly one active version per profile
            new = self._version_row(
                profile, version, rel, meta, threshold=current.threshold, active=True
            )
            s.add(current)
            s.add(new)
            s.commit()
            s.refresh(new)
            self._load_active(s, profile)
            return new

    @staticmethod
    def _next_version(s: Session, profile: Profile) -> int:
        versions = s.exec(select(ModelVersion.version).where(ModelVersion.profile == profile))
        return max(versions.all(), default=0) + 1

    def set_threshold(self, profile: Profile, threshold: float) -> ModelVersion:
        """Change the active threshold and re-flag this profile's *unreviewed* images.

        Reviewed images keep their flag, because a human verdict was given on
        what the reviewer saw; rewriting it would corrupt the confusion matrix.
        """
        with Session(self._engine) as s:
            row = s.get(ModelVersion, self.active(profile).id)
            row.threshold = threshold
            s.add(row)
            s.connection().execute(
                text(
                    "UPDATE image SET flagged = (meta_score >= :t) "
                    "WHERE meta_score IS NOT NULL "
                    "AND batch_id IN (SELECT id FROM batch WHERE profile = :p) "
                    "AND id NOT IN (SELECT image_id FROM review)"
                ),
                {"t": threshold, "p": profile.value},
            )
            s.commit()
            self._load_active(s, profile)
            return self.active(profile)

    def metrics_points(self, profile: Profile) -> dict[str, list[dict]]:
        """Score/label pairs for the Metrics Lab.

        - `seed`: out-of-fold predictions from the active model's cross-validation;
        - `reviewed`: live scores of human-reviewed images vs. the human label.
        """
        with self._lock:
            meta = self._active[profile].meta
        pairs = zip(meta.oof_scores, meta.oof_labels, strict=True)
        seed = [{"score": score, "label": label} for score, label in pairs]

        with Session(self._engine) as s:
            rows = s.exec(
                select(ImageRecord.meta_score, Review.decision)
                .join(Review, Review.image_id == ImageRecord.id)
                .join(Batch, Batch.id == ImageRecord.batch_id)
                .where(Batch.profile == profile, ImageRecord.meta_score.is_not(None))
            ).all()
        reviewed = [
            {"score": round(score, 4), "label": Decision(decision).label}
            for score, decision in rows
        ]
        return {"seed": seed, "reviewed": reviewed}
