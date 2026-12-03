# Argus

**Batch vision QA with a human in the loop.** Upload a batch of photos and a computer-vision pipeline scores each one. A LightGBM meta-model decides which need a human, reviewers confirm or reject the flags, and every decision retrains the model. Live precision/recall shows the trade-off between false alerts and missed cases.

> 🚧 Work in progress, built in phases. See [`docs/PLAN.md`](docs/PLAN.md) for the roadmap and progress.

## Stack
- **CV / ML:** Python 3.12 · OpenCV · NumPy · MediaPipe · EasyOCR · PyTorch · scikit-learn · LightGBM · SHAP
- **Backend:** FastAPI · SQLModel · SQLite / PostgreSQL · Server-Sent Events
- **Frontend:** React · TypeScript · Vite · Tailwind · React Three Fiber
- **Ops:** Docker · GitHub Actions · Hugging Face Spaces

## Quick start (dev)
```bash
cd backend && uv sync && uv run fastapi dev app/main.py
cd frontend && npm install && npm run dev   # open http://localhost:5173
```

## Learning journal
Each phase has a write-up in [`docs/`](docs/) explaining the concepts and the code.
