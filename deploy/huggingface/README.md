---
title: Argus
emoji: 👁️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
short_description: Batch image QA with CV, LightGBM and a human in the loop
---

# Argus: batch vision QA with a human in the loop

Upload a batch of photos (portraits or inspection shots). A computer-vision
pipeline (OpenCV, MediaPipe, EasyOCR, a PyTorch crack classifier) scores each
one, and a LightGBM meta-model decides which need a human. Reviewer decisions
retrain the model, and the metrics lab shows the trade-off between false
alerts and missed issues.

Click **Try the demo** to see a scan without uploading anything.

Source code and full docs: https://github.com/RiteshS1/argus

*Note: this free Space has an ephemeral disk. Uploads, reviews and retrained
models reset when the Space restarts.*
