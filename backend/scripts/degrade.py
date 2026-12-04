"""Image degradations with a continuous *severity* knob in [0, 1].

These are pure functions (image in → image out), which keeps them trivial to
unit-test. `make_synthetic.py` uses them to build a labelled seed set where we
*know* the ground truth.

Why graded severity instead of "blurry vs. sharp"? Real data has a grey zone.
A severity of 0.45 is noticeable but acceptable; 0.55 is a real problem.
Sampling severities across the whole range puts many images near that
boundary, so the models face genuinely hard cases and the metrics look like
real life (AUC around 0.85–0.95, not a suspicious 0.999).
"""

from __future__ import annotations

import cv2
import numpy as np

Image = np.ndarray  # H×W×3 uint8, BGR (OpenCV's channel order)


def gaussian_blur(img: Image, s: float) -> Image:
    """Out-of-focus blur. sigma grows from 0.5 px (invisible) to 5 px (very soft)."""
    sigma = 0.5 + 4.5 * s
    return cv2.GaussianBlur(img, ksize=(0, 0), sigmaX=sigma)  # ksize (0,0) = derive from sigma


def motion_blur(img: Image, s: float, rng: np.random.Generator) -> Image:
    """Camera-shake blur: convolve with a rotated line kernel of length 3–23 px."""
    length = 3 + int(20 * s)
    kernel = np.zeros((length, length), np.float32)
    kernel[length // 2, :] = 1.0  # horizontal line…
    angle = rng.uniform(0, 180)
    rot = cv2.getRotationMatrix2D((length / 2 - 0.5, length / 2 - 0.5), angle, 1.0)
    kernel = cv2.warpAffine(kernel, rot, (length, length))  # …rotated to a random angle
    kernel /= kernel.sum()  # normalise so overall brightness is preserved
    return cv2.filter2D(img, -1, kernel)


def underexpose(img: Image, s: float) -> Image:
    """Too dark: scale brightness down to as little as 15%, plus a darkening gamma."""
    scaled = img.astype(np.float32) / 255.0 * (1.0 - 0.85 * s)
    return np.clip(255.0 * scaled ** (1.0 + s), 0, 255).astype(np.uint8)


def overexpose(img: Image, s: float) -> Image:
    """Too bright: blend each pixel toward white by up to 90%.

    A blend (rather than a multiplicative gain) behaves the same on dark and
    already-bright scenes. A gain would saturate bright concrete to pure white
    even at low severity, which would make the label lie.
    """
    f = img.astype(np.float32)
    return np.clip(f + (255.0 - f) * (0.9 * s), 0, 255).astype(np.uint8)


def add_noise(img: Image, s: float, rng: np.random.Generator) -> Image:
    """Sensor noise: additive Gaussian noise with std 5–50 intensity levels."""
    noise = rng.normal(0.0, 5 + 45 * s, img.shape)
    return np.clip(img.astype(np.float32) + noise, 0, 255).astype(np.uint8)


def cut_off(img: Image, s: float, rng: np.random.Generator) -> Image:
    """Badly framed shot: crop away 10–55% from one side, then resize back.

    The subject ends up sliced by the frame edge, like a photographer who
    framed too tight. Resizing back keeps every image the same size.
    """
    h, w = img.shape[:2]
    cut = int((0.10 + 0.45 * s) * min(h, w))
    side = rng.integers(4)  # 0=left, 1=right, 2=top, 3=bottom
    crops = [img[:, cut:], img[:, : w - cut], img[cut:, :], img[: h - cut, :]]
    return cv2.resize(crops[side], (w, h), interpolation=cv2.INTER_LINEAR)


def stamp_timestamp(img: Image, text: str) -> Image:
    """Burn a dash-cam style timestamp into the bottom-left corner.

    Inspection cameras stamp the capture time on every photo. The OCR check
    later verifies that this stamp is present and readable.
    """
    out = img.copy()
    font, scale, thickness = cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2
    (tw, th), baseline = cv2.getTextSize(text, font, scale, thickness)
    x, y = 8, out.shape[0] - 10
    # A dark box behind the text keeps it readable on any background.
    cv2.rectangle(out, (x - 4, y - th - 6), (x + tw + 4, y + baseline), (0, 0, 0), -1)
    cv2.putText(out, text, (x, y), font, scale, (255, 255, 255), thickness, cv2.LINE_AA)
    return out
