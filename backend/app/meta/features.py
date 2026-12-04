"""Feature schema per profile, and the SQL that builds the training table.

The meta-model needs a fixed column order, so the schema is written out
explicitly here (a test asserts the checks produce exactly these names).

Features are stored in the database in **long format**, one row per
(image, feature name, value). Long format is flexible: a new check adds new
names without a schema migration. Models want **wide format** (one row per
image, one column per feature), so `reviewed_features_sql` pivots with
*conditional aggregation*:

    MAX(CASE WHEN f.name = 'blur_var' THEN f.value END) AS blur_var

For each image, every row except the 'blur_var' one yields NULL, and MAX
ignores NULLs, so the result is the blur_var value. That's the portable
pivot that works in SQLite and PostgreSQL alike.
"""

from __future__ import annotations

from app.domain import Profile

QUALITY = ["blur_var", "brightness", "contrast", "dark_clip", "bright_clip", "noise_sigma"]
FACES = ["face_count", "face_area", "face_offset", "min_ear", "max_blink", "max_face_cut"]
OCR = ["text_boxes", "ocr_conf_mean", "has_timestamp", "stamp_conf"]
CRACK = ["crack_prob"]

FEATURE_NAMES: dict[Profile, list[str]] = {
    Profile.PORTRAIT: QUALITY + FACES,
    Profile.INSPECTION: QUALITY + OCR + CRACK,
}


def reviewed_features_sql(profile: Profile) -> str:
    """SQL returning one wide row per *reviewed* image of `profile`.

    Column names come from the trusted FEATURE_NAMES constant (never from
    user input), so building the column list with an f-string is safe. The
    profile value itself is passed as a bound parameter (`:profile`).
    """
    pivot = ",\n  ".join(
        f"MAX(CASE WHEN f.name = '{name}' THEN f.value END) AS {name}"
        for name in FEATURE_NAMES[profile]
    )
    return f"""
SELECT
  i.id AS image_id,
  r.decision AS decision,
  {pivot}
FROM image AS i
JOIN batch AS b ON b.id = i.batch_id
JOIN review AS r ON r.image_id = i.id
JOIN feature AS f ON f.image_id = i.id
WHERE b.profile = :profile
GROUP BY i.id, r.decision
ORDER BY i.id
"""
