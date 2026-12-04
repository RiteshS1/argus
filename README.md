# Argus

**🔗 Live: https://argus-ai-six.vercel.app** (frontend on Vercel; API on Google Cloud Run, also reachable at https://argusai.cloud.run). Open the studio and click *Try the demo*; the free backend sleeps when idle, so the first studio visit takes about a minute to wake it (the studio explains this while you wait). English / 日本語.

**Batch vision QA with a human in the loop.** Upload a batch of photos and a computer-vision pipeline scores each one. A LightGBM meta-model decides which need a human, reviewers confirm or reject the flags (plus a random audit sample), and every decision retrains the model. A metrics lab shows the trade-off between **false alerts** and **missed cases** and recommends the lowest-cost threshold.

## How it works
| Profile | Checks (gated per profile to keep CPU inference fast) |
|---|---|
| **Portraits** | Sharpness, exposure, noise (OpenCV) · closed eyes via Eye Aspect Ratio + blink blendshapes, faces cut off by the frame (MediaPipe) |
| **Inspection** | Sharpness, exposure, noise · capture-timestamp OCR (EasyOCR) · crack classifier (PyTorch MobileNetV3) with Grad-CAM heatmaps |

Then: features → **LightGBM meta-model** (compared against a logistic-regression baseline) → `P(issue)` → flag if ≥ threshold → **review queue** (keyboard-first, SHAP explanations) → **retrain** with reviewer labels.

## Results
| Model | Evaluation | Result |
|---|---|---|
| Crack classifier (MobileNetV3, transfer learning) | 4,058 held-out images | precision **0.9985**, recall **0.998** (a known-easy dataset) |
| Meta-model v1, portraits | 5-fold CV on 500 synthetic seed images | ROC-AUC **0.872** (baseline 0.869) |
| Meta-model v1, inspection | 5-fold CV on 500 synthetic seed images | ROC-AUC **0.933** (baseline 0.937) |

The seed set deliberately includes borderline degradations and 5% label noise, so the metrics are realistic.

## Stack
- **CV / ML:** Python 3.12 · OpenCV · NumPy · MediaPipe · EasyOCR · PyTorch · scikit-learn · LightGBM · pandas
- **Backend:** FastAPI · SQLModel · SQLite / PostgreSQL · Server-Sent Events · background worker
- **Frontend:** React · TypeScript · Vite · Tailwind · React Query · Motion · GSAP ScrollTrigger · Lenis · in-browser Sobel edges · English/日本語
- **Ops:** Docker (multi-stage) · docker-compose · GitHub Actions CI · Google Cloud Run (Cloud Build + Artifact Registry)

## Run locally
```bash
# Backend (Python 3.12 via uv)
cd backend && uv sync
uv run python -m scripts.download_data      # datasets + face model (~450 MB, once)
uv run fastapi dev app/main.py              # http://127.0.0.1:8000/docs

# Frontend
cd frontend && npm install && npm run dev   # http://localhost:5173

# Or everything in Docker
docker build -t argus . && docker run -p 7860:7860 argus      # SQLite
docker compose up --build                                     # PostgreSQL
```
Re-create the models from scratch: `make_synthetic` → `train_crack` → `seed_meta` (all under `uv run python -m scripts.…`).

## Tests
`cd backend && uv run pytest` (33 tests, including end-to-end upload → review → retrain) · `cd frontend && npm test`

## Docs
- [`docs/FILES.md`](docs/FILES.md): every file, the complex code explained, bugs we fixed
- [`docs/INTERVIEW_GUIDE.md`](docs/INTERVIEW_GUIDE.md): pitch + basic → advanced Q&A
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): Docker, Google Cloud Run, configuration
- [`docs/00-architecture.md`](docs/00-architecture.md) · [`docs/PLAN.md`](docs/PLAN.md)

## Data credits
Concrete Crack Images for Classification (Özgenel, 2018, CC BY 4.0) · Labeled Faces in the Wild (UMass Amherst) · MediaPipe Face Landmarker (Google, Apache 2.0).
