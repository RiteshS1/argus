# CLAUDE.md — Argus

Argus is a batch image QA app. A Python computer-vision pipeline scores uploaded images, a LightGBM meta-model decides which to flag, a human reviewer confirms or rejects the flags, and those decisions retrain the model. The UI is React with 3D scan animations.

The full plan, phase checklist and decision log are in `docs/PLAN.md`. Read its **Phase tracker** before starting work.

**Current status:** All phases done + frontend redesign (landing at `/`, studio at `/app`, EN/日本語). Frontend on Vercel (https://argusproject.vercel.app, `vercel deploy --prod` from frontend/); API on Google Cloud Run (https://argus-576731027600.us-central1.run.app; non-API paths redirect to Vercel via ARGUS_FRONTEND_URL). The user wants everything on free tiers. End-of-project cleanup done (see docs/PLAN.md). Next: the user's Q&A. Deploy only when the user asks; Cloud Build must stay on its free default machine.

---

## Working agreement (non-negotiable)

- **IMPORTANT: Never assume or guess the user's ideas.** When a choice is genuinely theirs, ask. Before a notable design decision, discuss it with a concrete example, then proceed.
- **IMPORTANT: Always ask before deleting or removing anything**: files, code blocks, dependencies, git history, or anything on the system.
- **Stay inside this repo.** Allowed outside it: package caches (uv, npm), model/dataset caches, Claude memory, and anything else clearly relevant to the project. Never touch other projects.
- **Work phase by phase, in order.** Each phase must be verified (tests pass, it runs) before the next starts.
- **Current mode (user's request):** build all phases continuously without pausing for walkthroughs. Keep `docs/FILES.md` (file map + complex blocks) and `docs/INTERVIEW_GUIDE.md` updated as code lands. When the app is deploy-ready, tell the user; they read the docs, then we do a Q&A.
- **Cleanup:** the end-of-project cleanup is done; any further deletion still needs the user's approval.
- **Small, clean commits.** One logical change per commit, using [Conventional Commits](https://www.conventionalcommits.org) (`feat(backend): …`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`). Push after each phase. Never force-push or rewrite history without asking.
- The user must be able to **explain every line in an interview**. Prefer clear code over clever code.

## Context hygiene (keep sessions efficient)

- **Do not read the whole codebase.** Start from this file and the Phase tracker, then open only the files the task touches. Use `grep`/glob to locate code before reading.
- Read large files in ranges. Don't re-read a file you just edited.
- Don't open `data/`, `models/`, `node_modules/`, `.venv/` or lockfiles unless a task requires it.
- When context gets long between phases, summarize progress into `docs/PLAN.md` so a fresh session can resume.

## Engineering standards

**General:** SOLID and DRY. One responsibility per module. Configuration lives in one place (`backend/app/config.py`; the frontend uses `import.meta.env`). No magic numbers: name thresholds as constants or settings. No dead code or commented-out code.

**Python (backend/)**
- Python **3.12**, pinned via uv. The system Python is 3.15, which is too new for torch/mediapipe wheels.
- Type hints everywhere; `ruff` for lint and format.
- Every module gets a docstring explaining *why* it exists. Comment non-obvious lines (the math, the thresholds, the trade-offs), not obvious ones.
- **Checks follow one interface** (`Check` protocol in `app/pipeline/`). The runner iterates a registry selected by the profile, so a new check can be added without editing the runner (Open/Closed).
- Models load once at startup (FastAPI lifespan) and are injected via dependencies, never loaded per request.
- Pure functions for math/metrics, so they're easy to unit-test.

**TypeScript (frontend/)**
- `strict` mode, no `any`. Pure logic (metrics, API client, SSE) lives in `src/lib/` and is unit-tested. Components stay presentational.
- Every animation respects `prefers-reduced-motion`.

**Testing:** every phase ships tests for its logic (`pytest`, `vitest`). A phase is not done until its tests pass.

## Commands

```bash
# Backend (run from backend/)
uv sync                        # install deps into .venv
uv run fastapi dev app/main.py # dev server at http://127.0.0.1:8000 (docs at /docs)
uv run pytest                  # tests
uv run ruff check . && uv run ruff format .

# Frontend (run from frontend/)
npm install
npm run dev                    # http://localhost:5173 (proxies /api to :8000)
npm run test                   # vitest
npm run build && npm run lint

# Data & models (run from backend/, in order; only to rebuild from scratch)
uv run python -m scripts.download_data && uv run python -m scripts.make_synthetic
uv run python -m scripts.train_crack && uv run python -m scripts.seed_meta
uv run python -m scripts.hero_specimens <photos dir>   # landing-page specimens → frontend/public/specimens

# Docker & deploy (run from repo root)
docker build -t argus:local . && docker run --rm -p 7860:7860 argus:local
docker compose up --build              # with PostgreSQL
deploy/deploy_cloudrun.sh argus-516708 # backend deploy (gcloud auth login once)
cd frontend && vercel deploy --prod     # frontend deploy
deploy/deploy_hf.sh <hf-username>      # only for HF PRO accounts
```
*(Update this section whenever a phase adds a command.)*

## Repo map

```
backend/   FastAPI app (app/), pipeline checks, meta-model, scripts/, tests/
frontend/  Vite + React + TS + Tailwind + Motion/GSAP/Lenis; copy lives in src/i18n/locales/*.json via i18next (en.json is the source; add every key to ja.json too, a test enforces it)
docs/      PLAN.md (plan + tracker), NN-*.md learning journal, INTERVIEW.md
data/      datasets (gitignored, created by scripts)
models/    model weights (gitignored except small shipped weights)
```

## Gotchas

- Training uses Apple **MPS** (`torch.device("mps")`). Docker/HF Spaces use **CPU** wheels, so always choose the device through one helper.
- LightGBM on macOS needs `libomp` (installed via brew).
- HF Spaces has an ephemeral disk: SQLite and the demo data are re-seeded on boot.
- **Never import LightGBM before torch / never remove the guard in `app/__init__.py`** (OpenMP segfault).
- Enum DB columns use `sa_type=String`; raw SQL compares enum *values*.

## Keeping this file useful

Keep this file short. It's loaded every session. Add a rule only when a mistake repeats or a convention is decided. Put long explanations in `docs/`. Update **Current status** at the end of every phase.
