"""Shared domain vocabulary (enums) used by the pipeline, database and API.

`StrEnum` members are real strings, so they serialise to JSON and store in
SQL as plain text ("portrait"), while the code still gets autocompletion and
typo-safety.
"""

from enum import StrEnum


class Profile(StrEnum):
    """What kind of batch this is; decides which checks run (profile gating)."""

    PORTRAIT = "portrait"  # event / ID photos
    INSPECTION = "inspection"  # surface / infrastructure photos


class BatchStatus(StrEnum):
    QUEUED = "queued"
    PROCESSING = "processing"
    DONE = "done"
    FAILED = "failed"


class Decision(StrEnum):
    """A reviewer's verdict. Together with whether the image was flagged, this
    gives one cell of the confusion matrix."""

    CONFIRMED = "confirmed"  # flagged & really bad → true positive
    FALSE_ALERT = "false_alert"  # flagged but fine   → false positive
    MISSED = "missed"  # not flagged but bad → false negative (found via audit)
    OK = "ok"  # not flagged & fine  → true negative

    @property
    def label(self) -> int:
        """Ground-truth label for training: 1 = image has a real issue."""
        return int(self in (Decision.CONFIRMED, Decision.MISSED))
