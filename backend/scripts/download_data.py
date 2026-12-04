"""Download every external asset Argus needs: datasets and pretrained models.

Run:  uv run python -m scripts.download_data

The script is **idempotent**: anything already on disk is skipped, so it's
safe to re-run after a failure. Archives are verified with SHA-256 when the
publisher provides a hash, which catches truncated or tampered downloads.

What it fetches
- Concrete Crack Images (Özgenel 2018, CC BY 4.0, 40k 227x227 images in
  Positive/Negative folders): trains the PyTorch crack classifier.
- LFW "funneled" (Labeled Faces in the Wild, 13k face photos): clean
  portraits for the synthetic portrait seed set.
- MediaPipe Face Landmarker (.task): 478 face landmarks + blendshapes, used
  for the eyes-closed and face-cut-off checks.
"""

from __future__ import annotations

import hashlib
import subprocess
import tarfile
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.config import get_settings

settings = get_settings()
RAW_DIR = settings.data_dir / "raw"


@dataclass(frozen=True)
class RemoteFile:
    """A file we download once: where it comes from and where it lands."""

    url: str
    dest: Path
    sha256: str | None = None  # verified when known


CRACK_ARCHIVE = RemoteFile(
    url=(
        "https://data.mendeley.com/public-files/datasets/5y9wdsg2zt/files/"
        "8a70d8a5-bce9-4291-bab9-b48cfb3e87c3/file_downloaded"
    ),
    dest=RAW_DIR / "concrete_crack.rar",
    sha256="08d7dc505a4f5a0330cee2fa2a1ae4b5b4f98bcffd0549b774caf7959bb1f02f",
)
LFW_ARCHIVE = RemoteFile(
    url="https://ndownloader.figshare.com/files/5976015",
    dest=RAW_DIR / "lfw_funneled.tgz",
)
FACE_LANDMARKER = RemoteFile(
    url=(
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
        "face_landmarker/float16/1/face_landmarker.task"
    ),
    dest=settings.models_dir / "face_landmarker.task",
)

# Where the extracted datasets end up (consumed by later scripts).
CRACK_DIR = RAW_DIR / "concrete_crack"  # → Positive/ and Negative/
LFW_DIR = RAW_DIR / "lfw_funneled"  # → <Person_Name>/<Person_Name>_0001.jpg


def sha256_of(path: Path) -> str:
    """Hash a file in 1 MB chunks so large archives never load fully into RAM."""
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(remote: RemoteFile) -> Path:
    """Stream `remote.url` to disk (skipping if present) and verify its hash."""
    if remote.dest.exists():
        print(f"✓ {remote.dest.name} already present")
        return remote.dest

    remote.dest.parent.mkdir(parents=True, exist_ok=True)
    # Write to a temp name first: an interrupted download never looks complete.
    partial = remote.dest.with_suffix(remote.dest.suffix + ".part")
    print(f"↓ {remote.dest.name}")
    with (
        httpx.stream("GET", remote.url, follow_redirects=True, timeout=60) as response,
        partial.open("wb") as f,
    ):
        response.raise_for_status()
        total = int(response.headers.get("content-length", 0))
        done = 0
        for chunk in response.iter_bytes(1 << 20):
            f.write(chunk)
            done += len(chunk)
            if total:
                print(f"\r  {done / total:6.1%} of {total / 1e6:.0f} MB", end="", flush=True)
    print()

    if remote.sha256 and sha256_of(partial) != remote.sha256:
        partial.unlink()
        raise RuntimeError(f"Checksum mismatch for {remote.dest.name}; deleted partial file")
    partial.rename(remote.dest)
    return remote.dest


def extract_crack_dataset() -> None:
    """Extract the .rar with the system `tar` (bsdtar/libarchive reads RAR)."""
    if (CRACK_DIR / "Positive").exists():
        print("✓ crack dataset already extracted")
        return
    CRACK_DIR.mkdir(parents=True, exist_ok=True)
    print("⇲ extracting crack dataset (40k images)…")
    subprocess.run(["tar", "-xf", str(CRACK_ARCHIVE.dest), "-C", str(CRACK_DIR)], check=True)


def extract_lfw() -> None:
    """Extract LFW with Python's tarfile, using the 'data' filter for safety."""
    if LFW_DIR.exists():
        print("✓ LFW already extracted")
        return
    print("⇲ extracting LFW (13k images)…")
    with tarfile.open(LFW_ARCHIVE.dest) as tar:
        # filter="data" blocks path-traversal tricks (absolute paths, `..`).
        tar.extractall(RAW_DIR, filter="data")
    # The archive's top folder is `lfw_funneled/`, which matches LFW_DIR.


def main() -> None:
    for remote in (CRACK_ARCHIVE, LFW_ARCHIVE, FACE_LANDMARKER):
        download(remote)
    extract_crack_dataset()
    extract_lfw()
    print("All assets ready.")


if __name__ == "__main__":
    main()
