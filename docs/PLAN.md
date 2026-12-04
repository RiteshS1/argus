# Argus: Project Plan

## Goal
Build a portfolio-grade **AI engineering** project that shows computer vision, classical + deep ML, human-in-the-loop learning, Python backend engineering, and a creative 3D frontend, and be able to explain every line of it.

**One-line pitch:** *Upload a batch of photos. Argus scans each one with a CV pipeline, a LightGBM model decides which need a human, reviewers confirm or reject the flags, and every decision makes the model smarter, with live precision/recall to show the trade-off between false alerts and missed cases.*

## Features (v1)
1. **Batch upload** (10–100 images) with a **profile**:
   - `portrait`: event/ID photos → quality + faces
   - `inspection`: surface/infrastructure photos → quality + OCR + crack model
2. **Live computer-vision lens scan:** a lens glides over the photo being checked while each photo's eye opens and turns green or red, in real time (Server-Sent Events). The landing page hero is a 3D sphere of 100 eyes (Argus Panoptes).
3. **Review queue:** flagged images plus a random **audit sample** of unflagged ones. Bounding boxes, Grad-CAM crack heatmaps, reason chips ("Blurry", "Eyes closed") and SHAP "why flagged" bars. Keyboard-first (`J/K` move, `C` confirm, `F` false alert, `M` missed, `O` ok).
4. **Metrics Lab:** threshold slider and cost-ratio slider, live confusion matrix, PR curve, recommended threshold, model-version comparison, **Retrain** button.
5. **Deployed** as one Docker image on Hugging Face Spaces.

*Deferred past v1:* Insights page (face clusters, duplicates, SQL stats), particle backdrop, Redis/Celery queue.

## Architecture
```
React (Vite · TS · Tailwind · Motion · GSAP · Lenis · i18next)
        │  REST + SSE (/api/…)
        ▼
FastAPI ── lifespan loads models once
  ├─ pipeline/   Check protocol → registry per profile
  │     quality (OpenCV/NumPy) · faces (MediaPipe + YuNet/SFace) · ocr (EasyOCR) · defects (PyTorch + Grad-CAM)
  ├─ meta/       SQL → pandas features → LightGBM (vs LogisticRegression baseline) → SHAP
  ├─ runner      thread pool; publishes per-stage progress events → SSE
  └─ SQLModel →  SQLite (dev, HF Spaces) | PostgreSQL (docker-compose)
```

### How labels work (the human-in-the-loop core)
| Image was… | Reviewer says | Label `y` (has real issue) |
|---|---|---|
| Flagged | Confirmed issue | 1 (true positive) |
| Flagged | False alert | 0 (false positive) |
| Not flagged (audit sample) | Missed issue | 1 (false negative) |
| Not flagged (audit sample) | OK | 0 (true negative) |

Without the audit sample we could never see missed cases, so recall would be unmeasurable.

**Cold start:** `make_synthetic.py` degrades clean images (blur, dark, overexposed, noise, cropped faces) **at graded severities, including borderline and mild cases plus label noise**, so the first model has realistic, non-trivial metrics.

### Data model
`batches` · `images` · `check_results` (one row per image × check: score, reason, details) · `detections` (boxes) · `reviews` · `model_versions`. The meta-model's feature table comes from one SQL query that pivots `check_results` (conditional aggregation).

## Phase tracker
Status legend: ⬜ todo · 🟨 in progress · ✅ done

| # | Phase | Status |
|---|---|---|
| P0 | Scaffold: repo, CLAUDE.md, plan, GitHub remote, uv backend, Vite frontend, architecture doc | ✅ |
| P1 | Data + model downloads; synthetic seed generator (graded severities + borderline cases) | ✅ |
| P2 | CV checks: quality, faces, OCR; `Check` protocol; profile registry; tests | ✅ |
| P3 | PyTorch crack classifier (MobileNetV3, MPS) + Grad-CAM; test-set report | ✅ |
| P4 | Backend: DB models, upload/review API, job runner, SSE progress | ✅ |
| P5 | LightGBM meta-model: SQL features, CV vs baseline, SHAP, retrain endpoint | ✅ |
| P6 | Frontend: Upload, DNA Scan, Review queue, Metrics Lab | ✅ |
| P7 | Ship: Dockerfile, compose (Postgres), CI, Cloud Run deploy, README, interview guide | ✅ |

### Phase checklists
- **P0:** `.gitignore`/`.editorconfig` · CLAUDE.md · this plan · GitHub repo `RiteshS1/argus` (public) · backend scaffold (uv, FastAPI health route, pytest, ruff) · frontend scaffold (Vite React-TS, Tailwind, API proxy) · `docs/00-architecture.md` · quiz
- **P1:** `scripts/download_data.py` (crack dataset via Mendeley, LFW via scikit-learn, MediaPipe face landmarker, YuNet + SFace ONNX) · `scripts/make_synthetic.py` · `docs/01-*` · quiz
- **P2:** `pipeline/base.py` (Check protocol + result types) · `quality.py` · `faces.py` · `ocr.py` · `registry.py` (profile gating) · tests · `docs/02-*` · quiz
- **P3:** `scripts/train_crack.py` · `pipeline/defects.py` (inference + Grad-CAM) · `models/crack_report.json` · `docs/03-*` · quiz
- **P4:** `models.py` · `db.py` · `api/*` · `runner.py` · `events.py` · API tests · `docs/04-*` · quiz
- **P5:** `meta/features.py` · `meta/train.py` · `meta/explain.py` · `scripts/seed_meta.py` · `/model/retrain` · `docs/05-*` · quiz
- **P6:** Upload · Scan (DNA helix + scan beam) · Review · Metrics Lab · `lib/metrics.ts` + vitest · `docs/06-*` · quiz
- **P7:** multi-stage Dockerfile · docker-compose · GitHub Actions CI · HF Space deploy · README with real metrics + GIF · `docs/07-deployment.md` · `docs/INTERVIEW.md` · quiz

## Decision log
| Decision | Why |
|---|---|
| i18next + react-i18next + browser language detector (replaced the first hand-rolled typed dictionaries) | Industry standard: JSON locales that translation platforms understand, CLDR plurals, `<Trans>` for rich text; typed keys + a parity test keep the safety of the first version |
| Redesign: lens scan replaces DNA helix | User found the helix unclear; the lens reads as computer vision and needs no WebGL on the studio pages |
| Redesign: Motion + Lenis + GSAP | Motion for component/hover/route animation, Lenis for smooth scroll, GSAP ScrollTrigger only for the pinned how-it-works section |
| Python 3.12 via uv | System Python 3.15 is too new for torch/mediapipe wheels; uv makes the pin reproducible |
| FastAPI + SQLModel | Typed, async, auto OpenAPI docs; SQLModel = SQLAlchemy + Pydantic in one model |
| SQLite (dev/HF) + Postgres (compose) | Same SQLAlchemy code; SQLite needs zero setup on the ephemeral HF disk, while compose proves real SQL |
| MediaPipe (eyes) + YuNet/SFace (face embeddings) | Avoids dlib compile pain; all ship as small ONNX/task files |
| EasyOCR | Pure pip install (uses the torch we already have); no system tesseract |
| MobileNetV3-small for cracks | Small (~6 MB) and fast on CPU, so it fits HF free tier inference |
| In-process thread-pool runner | Enough for 100-image batches; Redis/Celery documented as a scale-up path |
| Profile-gated pipeline | Only run relevant checks, which keeps CPU inference on HF Spaces fast |
| ~~One Docker image on HF Spaces~~ → **Google Cloud Run** | HF now requires PRO for Docker Spaces (402 on create). Cloud Run runs the same image: 4 GiB, scale-to-zero, max 1 instance, no CPU throttling |
| YuNet/SFace face embeddings deferred | Only needed for the deferred Insights page (face clustering); v1 uses MediaPipe only |
| LightGBM built-in TreeSHAP instead of `shap` package | `shap`'s extension crashed next to torch's OpenMP runtime; built-in gives identical exact values |
| `OMP_NUM_THREADS=1` + torch imported first | Two OpenMP runtimes (torch + LightGBM) segfault on macOS; see docs/FILES.md, bug 1 |
| Enum columns stored as strings | Raw SQL filters on values; SQLAlchemy's Enum stored names |
| Per-profile quality thresholds | Portrait and concrete textures have very different natural sharpness |

## Live deployment
- URL: https://argus-576731027600.us-central1.run.app
- GCP project `argus-516708`, region `us-central1`, service `argus`, images in Artifact Registry `argus`.
- IAM change (approved by user): `roles/cloudbuild.builds.builder` granted to the default compute service account, so Cloud Build can read sources and push images.

## Frontend redesign (Dec 2026, after user feedback)
Landing page at `/` (hero with a live scan over four real photos, myth, how it works, concepts, FAQ, studio footer), studio at `/app` with a left sidebar of field notes, lens-based scan instead of the DNA helix, EN/日本語 with auto-detection, Motion + Lenis + GSAP ScrollTrigger. Second pass (user feedback): strictly black, white and greys on the landing page; colour only for flag/pass data in the studio; the 3D eye sphere was removed. Third pass: the studio got its own softer colour theme, a "How it flows" flowchart page, and a more readable metrics lab (plain-words summary, 100-square chart, score histogram, cost curve, Δ vs baseline).

## End-of-project cleanup (done, approved by the user on 2026-12-04)
- Deleted Vite boilerplate (`App.tsx`, `App.css`, `src/assets/`, `public/icons.svg`, `frontend/README.md`) and the pre-redesign `components/Layout.tsx`; replaced the default Vite favicon with the Argus eye.
- Removed unused dependencies: `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`, `@fontsource/chakra-petch` (frontend) and `shap` (backend; LightGBM's built-in TreeSHAP is used).
- Code-split every page with React Router `lazy` routes: the entry chunk went from ~858 kB to ~464 kB (149 kB gzipped).
- Removed local Docker leftovers (test containers, three test images, the compose volumes).
- Stopped all local dev/preview servers.
- Still optional: Japanese font CSS is ~180 kB gzipped (many unicode-range blocks); could load only when `lang=ja`. Old images in Artifact Registry (~1.46 GB each, ~$0.15/month each) can be pruned with a cleanup policy.
