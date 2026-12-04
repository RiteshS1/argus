"""Crack detection for inspection photos: a fine-tuned MobileNetV3 + Grad-CAM.

**Transfer learning:** MobileNetV3-small was pre-trained on ImageNet (1.2M
photos, 1000 classes), so its convolutional layers already detect edges,
textures and shapes. We keep those layers and replace only the final
classifier layer with a single output, "crack logit", then fine-tune on
the concrete-crack dataset. That needs a few thousand images and minutes of
training instead of millions of images and days.

**Grad-CAM** (Selvaraju et al., 2017) answers "where did the model look?":
1. Run the image forward and keep the last conv layer's activation maps A_k.
2. Back-propagate the crack logit to get ∂logit/∂A_k.
3. Average each gradient map → one importance weight w_k per channel.
4. heatmap = ReLU(Σ_k w_k · A_k), upsampled to the image size.
Bright regions are the pixels that pushed the prediction toward "crack".

Model building and preprocessing live here and are imported by
`scripts/train_crack.py`, so training and inference can never preprocess
differently (a classic, silent production bug).
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import torch
from torch import nn
from torchvision import models
from torchvision.transforms import v2 as T

from app.pipeline.base import CheckResult, Detection, Image

INPUT_SIZE = 224  # MobileNetV3's native resolution
# ImageNet statistics: the pre-trained layers expect inputs normalised this way.
IMAGENET_MEAN, IMAGENET_STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)

CRACK_THRESHOLD = 0.5  # probability above which the rule says "Crack detected"
HEATMAP_MIN_PROB = 0.2  # skip Grad-CAM for clearly crack-free images (saves time)
HEATMAP_BOX_LEVEL = 0.5  # heatmap ≥ 50% of its max is treated as the crack region


def pick_device() -> torch.device:
    """Apple GPU (MPS) or CUDA when available, else CPU. The single place that decides."""
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def build_model(pretrained: bool) -> nn.Module:
    """MobileNetV3-small with its last layer swapped for a 1-logit crack head."""
    weights = models.MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
    model = models.mobilenet_v3_small(weights=weights)
    # classifier = [Linear(576→1024), Hardswish, Dropout, Linear(1024→1000)].
    # Replace the final 1000-class layer with a single binary logit.
    last = model.classifier[-1]
    model.classifier[-1] = nn.Linear(last.in_features, 1)
    return model


def eval_transform() -> T.Compose:
    """Preprocessing for inference (and validation): resize → tensor → normalise."""
    return T.Compose(
        [
            T.ToImage(),  # HWC uint8 ndarray → CHW tensor
            T.Resize((INPUT_SIZE, INPUT_SIZE), antialias=True),
            T.ToDtype(torch.float32, scale=True),  # 0–255 → 0–1
            T.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )


def grad_cam(model: nn.Module, x: torch.Tensor) -> tuple[float, np.ndarray]:
    """Return (crack probability, heatmap at INPUT_SIZE in [0,1]) for one image."""
    store: dict[str, torch.Tensor] = {}
    target = model.features[-1]  # last conv block: the most semantic spatial maps

    def keep_activation(_module, _inputs, output):
        output.retain_grad()  # ask autograd to keep this tensor's gradient
        store["act"] = output

    handle = target.register_forward_hook(keep_activation)
    try:
        model.zero_grad()
        logit = model(x)[0, 0]
        logit.backward()
    finally:
        handle.remove()  # always remove hooks, or they pile up on every call

    # Read .grad from the hooked tensor itself: indexing first ([0]) would
    # create a new view tensor whose .grad is None.
    act, grad = store["act"][0], store["act"].grad[0]  # both (C, h, w)
    weights = grad.mean(dim=(1, 2))  # global-average the gradients: w_k
    cam = torch.relu((weights[:, None, None] * act).sum(dim=0)).detach()
    cam = cam / cam.max() if cam.max() > 0 else cam
    cam = cv2.resize(cam.cpu().numpy(), (INPUT_SIZE, INPUT_SIZE), interpolation=cv2.INTER_LINEAR)
    return float(torch.sigmoid(logit).item()), cam


def heatmap_box(heatmap: np.ndarray) -> tuple[int, int, int, int] | None:
    """Bounding box (x, y, w, h) of the largest hot region of a heatmap."""
    mask = (heatmap >= HEATMAP_BOX_LEVEL).astype(np.uint8)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    return tuple(int(v) for v in cv2.boundingRect(max(contours, key=cv2.contourArea)))


class CrackCheck:
    """Crack probability + Grad-CAM heatmap + box around the hottest region."""

    name = "crack"

    def __init__(self, weights_path: Path) -> None:
        # Inference runs on CPU: predictable latency, identical to HF Spaces.
        self._model = build_model(pretrained=False)
        self._model.load_state_dict(torch.load(weights_path, map_location="cpu"))
        self._model.eval()  # disables dropout and freezes batch-norm statistics
        self._transform = eval_transform()

    def run(self, image: Image) -> CheckResult:
        rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        x = self._transform(rgb).unsqueeze(0)  # add the batch dimension → (1, 3, H, W)

        with torch.no_grad():  # plain forward pass: no gradients needed
            prob = float(torch.sigmoid(self._model(x))[0, 0])

        heatmap, detections = None, []
        if prob >= HEATMAP_MIN_PROB:
            # Grad-CAM needs gradients, so this is a second, grad-enabled pass.
            prob, cam = grad_cam(self._model, x.requires_grad_(True))
            h, w = image.shape[:2]
            heatmap = cv2.resize(cam, (w, h), interpolation=cv2.INTER_LINEAR)
            box = heatmap_box(heatmap)
            if box and prob >= CRACK_THRESHOLD:
                detections.append(Detection("crack", box, "crack", prob))

        reasons = ["Crack detected"] if prob >= CRACK_THRESHOLD else []
        return CheckResult(
            self.name,
            {"crack_prob": prob},
            reasons=reasons,
            detections=detections,
            heatmap=heatmap,
        )
