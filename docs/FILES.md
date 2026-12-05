# File guide: what every file does, and how the tricky parts work

Read this top to bottom once and you'll be able to navigate the whole codebase. Part 1 is the map. Part 2 walks through the complex blocks in plain words. Part 3 lists the bugs we hit and how we fixed them, which make great interview stories.

---

## Part 1: The map

### The life of one image (follow this path through the code)
```
Browser drops files ─► POST /api/batches              backend/app/api/batches.py   create_batch()
                         saves files + DB rows,       backend/app/models.py
                         queues the batch ─────────►  backend/app/runner.py        BatchRunner.submit()
Background thread:  for each image
   analyze() runs the profile's checks ───────────►  backend/app/pipeline/analyze.py
      quality → faces | ocr → crack                   backend/app/pipeline/{quality,faces,ocr,defects}.py
   MetaService.score() → P(issue), flagged? ──────►  backend/app/meta/service.py
   features/boxes/heatmap saved to DB + disk
   every step publishes an event ─────────────────►  backend/app/events.py        EventBus
Browser EventSource ◄── GET /api/batches/{id}/events (SSE)
   scanReducer folds events into state ───────────►  frontend/src/lib/scan.ts
   lens + contact sheet render state ─────────────►  frontend/src/pages/ScanPage.tsx, components/scan/Lens.tsx
Reviewer opens queue ─► GET /api/batches/{id}/queue  ReviewPage.tsx
   PUT /api/images/{id}/review (decision) ────────►  backend/app/api/images.py    review_image()
Metrics lab ─► POST /api/meta/{profile}/retrain ──►  MetaService.retrain() → meta/train.py
```

### Root
| File | Purpose |
|---|---|
| `CLAUDE.md` | Working agreement and coding standards Claude reads every session |
| `README.md` | Project overview for GitHub visitors |
| `Dockerfile` | Multi-stage build: Node builds the React app, then a slim Python image runs everything on port 7860 |
| `docker-compose.yml` | Same image + PostgreSQL, to prove the app runs on a "real" database |
| `.github/workflows/ci.yml` | CI: lint, test, build (backend, frontend, Docker image) |
| `deploy/deploy_hf.sh` | One-command deploy to Hugging Face Spaces |
| `deploy/huggingface/README.md` | The Space's README (its YAML header tells HF to build the Dockerfile) |
| `models/crack_mobilenetv3.pt` | Trained crack-classifier weights (6 MB, committed) |
| `models/crack_report.json` | Crack model's held-out test metrics |
| `models/meta/*.joblib`, `seed_*.csv` | Meta-model v1 per profile + the seed feature tables used for retraining |

### Backend: `backend/app/`
| File | Purpose |
|---|---|
| `__init__.py` | **Native-runtime guard**: sets `OMP_NUM_THREADS=1` and imports torch first (see Part 3, bug 1) |
| `config.py` | All settings in one typed class; any field can be overridden with an `ARGUS_*` env var |
| `domain.py` | Shared enums: `Profile`, `BatchStatus`, `Decision` (with `.label`: 1 = real issue) |
| `models.py` | Database tables (SQLModel): batch, image, feature, detection, review, model_version |
| `db.py` | Engine creation (SQLite pragmas, Postgres support) and table creation |
| `schemas.py` | API request/response shapes, kept separate from DB tables |
| `deps.py` | FastAPI dependencies: hand long-lived services to routes |
| `events.py` | Thread-safe pub/sub with replay, the backbone of live progress |
| `runner.py` | Background worker: pipeline → score → store → events; picks the audit sample |
| `main.py` | App factory, lifespan (loads models once), routers, serves the built frontend |
| `api/batches.py` | Upload, demo batches, list, detail, review queue, **SSE stream** |
| `api/images.py` | Image detail (features, boxes, SHAP), files, heatmap, review upsert |
| `api/meta.py` | Model versions, retrain, threshold, Metrics Lab data |
| `api/views.py` | DB row → API schema helpers shared by routers |
| `pipeline/base.py` | The `Check` protocol, `CheckResult`, `Detection` |
| `pipeline/quality.py` | Sharpness, brightness, contrast, clipping, noise (classical CV) |
| `pipeline/faces.py` | MediaPipe landmarks → eye aspect ratio, blink score, faces cut by the frame |
| `pipeline/ocr.py` | EasyOCR → is a readable capture timestamp present? |
| `pipeline/defects.py` | MobileNetV3 crack classifier + Grad-CAM heatmap |
| `pipeline/registry.py` | Which checks run per profile; loads every model once |
| `pipeline/analyze.py` | Runs a check list on one image and merges results |
| `meta/features.py` | Feature schema per profile + the SQL pivot query |
| `meta/train.py` | LightGBM vs logistic-regression baseline with 5-fold CV |
| `meta/explain.py` | Per-image SHAP contributions (LightGBM's built-in TreeSHAP) |
| `meta/service.py` | Owns model versions: score, explain, retrain, threshold, metrics data |

### Backend: `backend/scripts/` (run once, offline)
| File | Purpose |
|---|---|
| `download_data.py` | Downloads datasets + face model, verifies checksums, extracts |
| `datasets.py` | Lists dataset images and applies the hash-based train/holdout split |
| `degrade.py` | Image damage functions (blur, darkness, noise…) with a severity knob |
| `make_synthetic.py` | Builds the labelled seed set and the demo batches |
| `train_crack.py` | Fine-tunes MobileNetV3 on the crack dataset, writes the test report |
| `seed_meta.py` | Runs the pipeline over the seed set and trains meta-model v1 |

### Backend tests: `backend/tests/`
`test_health` (smoke) · `test_degrade` · `test_quality` · `test_faces_ocr` · `test_defects` · `test_meta` · `test_api` (end-to-end: upload → process → review → retrain on real models).

### Frontend: `frontend/src/`
Two halves: `/` is the story (landing page), `/app/…` is the studio (the working tool).

| File | Purpose |
|---|---|
| `main.tsx` | Fonts, CSS, i18next initialisation, React Query client, router |
| `router.tsx` | URL → page (each page code-split with `lazy`); studio routes declare their sidebar notes in `handle.notes`; old URLs redirect |
| `index.css` | Design tokens: monochrome for the landing page, a `.studio` scope that redefines them (soft blue-black, blue accent, validated data colours); buttons, grain, flowchart dash animation |
| `i18n/locales/en.json`, `ja.json` | All copy, in i18next JSON (nested keys, `{{placeholders}}`, `_one`/`_other` plurals, `<portfolio>` tags for `<Trans>`) |
| `i18n/index.ts` | i18next + react-i18next + browser language detector set-up; keeps `<html lang>`/title in sync; `useLocale()` |
| `i18n/detect.ts` | Detection order (localStorage → navigator → our time-zone detector) and the storage key |
| `i18n/i18next.d.ts` | Type-safe keys: `t()` only accepts keys that exist in en.json |
| `i18n/detect.test.ts` | Time-zone hint, en/ja key parity, plural + interpolation rendering in both languages |
| `lib/api.ts` | Typed API client: the only place that calls `fetch` |
| `lib/types.ts` | TypeScript mirrors of the API schemas and SSE events |
| `lib/metrics.ts` (+ test) | Confusion matrix, precision/recall/F1, cost, best threshold, PR curve, score histogram, cost curve, per-100 split |
| `lib/scan.ts` (+ test) | Pure reducer: SSE events → state of every image |
| `lib/labels.ts` | Picks the translated name for features/stages/reasons, falls back to the raw key |
| `lib/text.ts` (+ test) | Splits text into words (English) or phrases/characters (Japanese) for reveal animations |
| `lib/gsap.ts` | Registers GSAP plugins once (ScrollTrigger, useGSAP) |
| `lib/sobel.ts` (+ test) | Sobel edge detection + RGBA→grey, used live on the hero photos |
| `hooks/useBatchEvents.ts` | Opens the EventSource and feeds the reducer |
| `hooks/useSmoothScroll.ts` | Lenis smooth scroll on GSAP's ticker (landing only, off for reduced motion) |
| `hooks/useReducedMotion.ts` | Live `prefers-reduced-motion` value |
| `components/scan/Lens.tsx` | The CV lens: dimmed photo + magnified circle + reticle, moved via CSS variables |
| `components/studio/BackendGate.tsx` | Holds studio screens until the sleeping backend answers; explains the cold start (2.13f) |
| `pages/GuidePage.tsx` | Studio field guide: CV techniques, the decision model, real-life uses, the stack, honest limits. Works without the backend |
| `pages/landing/UseCaseCard.tsx`, `UseCaseScenes.tsx` | Landing use cases: 3D tilt cards (Motion springs, translateZ layers) with line-art scenes and a detection box |
| `components/ui/StudioLink.tsx` | "Open the studio" link that pre-warms the backend on hover/focus |
| `components/studio/StudioShell.tsx` | Studio layout: left sidebar, top bar with language toggle, animated main board, mobile drawer |
| `components/studio/FieldNotes.tsx` | Sidebar accordion of formulas/concepts for the current screen |
| `components/ui/*` | `Eye` (state icon), `Tip`/`Term` (tooltips), `LangToggle`, `Wordmark`, `Viewfinder`, `Marquee` |
| `components/ImageOverlay.tsx` | Image + SVG boxes + Grad-CAM overlay |
| `components/ShapBars.tsx` | Diverging "why this score" bars |
| `components/PRCurve.tsx` | Precision–recall curve in plain SVG |
| `components/ConfusionMatrix.tsx` | 2×2 matrix with business names |
| `pages/landing/*` | `LandingPage` = Nav, Hero (+ Specimens), Myth, HowItWorks (+ StepVisual), Concepts, Faq, Footer, ScrubText |
| `pages/UploadPage.tsx` | Studio home: profile, dropzone, demo, recent batches |
| `pages/ScanPage.tsx` | Live scan: lens, stage rail, contact sheet |
| `pages/ReviewPage.tsx` | Keyboard-first review queue: keyboard guide (J/K/H, C/F for flagged, M/O for audit), a hint under each verdict, a "saved as label N, jumped to #X" confirmation, legends for boxes/heatmap/filmstrip |
| `pages/MetricsPage.tsx` | Plain-words summary, sliders, 100-square chart, score histogram, cost curve, confusion matrix, PR curve, versions (with Δ vs baseline), retrain |
| `components/charts/MetricsCharts.tsx` | `PlainSummary`, `UnitChart`, `ScoreHistogram`, `CostCurve` (plain SVG/HTML, hover tooltips) |
| `pages/PipelinePage.tsx` | "How it flows": clickable flowchart from upload to retrain, with live counts from the latest batch, the decision diamonds and the label table |
| `pages/LegacyRedirect.tsx` | Sends pre-redesign URLs (`/batches/…`) to `/app/…` |
| `public/specimens/*` | Hero photos (greyscale, 4:5) + `specimens.json` with real landmarks/boxes/scores, written by `backend/scripts/hero_specimens.py` |

*Every page is a lazily loaded chunk (`router.tsx` uses React Router `lazy`), so the landing page and the studio download independently.*

---

## Part 2: The complex blocks, explained

### 2.1 Sharpness = median of tile Laplacian variances (`pipeline/quality.py`)
The Laplacian is a second-derivative filter; it lights up at edges. A sharp photo has strong edges, so the filtered image has **high variance**; blur flattens it. We split the image into a 4×4 grid and take the **median** tile variance. Why? Inspection photos carry a burned-in timestamp (crisp white text). Measured globally, that text dominated the score and made blurry photos look sharp (we saw ~800 for both blurred and clean images). The median ignores the 1–2 tiles the stamp touches. That's *robust statistics*.

### 2.2 Noise estimation (`estimate_noise`)
Immerkær's kernel `[[1,-2,1],[-2,4,-2],[1,-2,1]]` is the difference of two Laplacians. It cancels smooth structure and edges, leaving mostly noise. Averaging the absolute response and multiplying by √(π/2)/6 converts it to a standard deviation. The unit test adds noise with σ=10 and checks the estimate lands between 8 and 12.

### 2.3 Eye Aspect Ratio (`pipeline/faces.py`)
Six landmarks per eye: two corners (p1, p4), two on the upper lid (p2, p3), two on the lower lid (p6, p5).
`EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|)` means eye height divided by eye width. Dividing by width makes it independent of face size. Open ≈ 0.25–0.35, closed < 0.15. MediaPipe also gives a learned `eyeBlink` score; the meta-model gets both and learns which to trust.

### 2.4 Grad-CAM (`pipeline/defects.py → grad_cam`)
1. A *forward hook* on the last conv block saves its activation maps (576 channels × 7×7).
2. `logit.backward()` computes the gradient of the crack logit with respect to those maps.
3. Average each channel's gradient into one weight: "how much does this channel matter for 'crack'?"
4. Weighted sum of the maps, then ReLU (keep only positive evidence), normalise, upsample to image size.
Bright = "these pixels pushed toward crack". `heatmap_box()` thresholds the heatmap at 50% and boxes the largest blob.

### 2.5 Transfer learning (`build_model`, `scripts/train_crack.py`)
MobileNetV3's ImageNet-trained layers already detect edges and textures. We swap the last layer (1000 classes → 1 logit) and fine-tune everything for 3 epochs with AdamW + cosine LR decay. `BCEWithLogitsLoss` = sigmoid + binary cross-entropy in one numerically stable op. The best epoch by validation loss is kept; the **holdout** split (never seen in training) gives the final report.

### 2.6 The hash-based split (`scripts/datasets.py`)
`md5(filename) % 10 == 0` → holdout. The split is deterministic on any machine with no split file to maintain, and it prevents **leakage**: the meta-model's seed/demo images come only from the holdout, so the crack model was never trained on them.

### 2.7 Synthetic seed data (`scripts/make_synthetic.py`)
Cold start: no reviews exist yet. We damage clean images with a known *severity* in [0.05, 1]; label = 1 if severity ≥ 0.5. Mild damage below 0.5 is labelled OK on purpose (borderline cases), and 5% of labels are flipped (reviewers disagree). Result: realistic AUCs (0.87 / 0.93) instead of a suspicious 0.999.

### 2.8 Long-format features + SQL pivot (`meta/features.py`)
The DB stores one row per (image, feature, value), so a new check needs no schema migration. Models want one row per image. The pivot:
```sql
MAX(CASE WHEN f.name = 'blur_var' THEN f.value END) AS blur_var
```
For each image group, only the `blur_var` row yields a value; all others yield NULL, which MAX ignores. This is *conditional aggregation*, and it's portable across SQLite and Postgres.

### 2.9 LightGBM vs baseline with out-of-fold predictions (`meta/train.py`)
`StratifiedKFold(5)` splits rows into 5 folds with the same issue ratio. `cross_val_predict` trains on 4 folds and predicts the 5th, five times, so every row gets a score from a model that never saw it. Those **OOF scores** give honest metrics and feed the Metrics Lab curves. The baseline (logistic regression) needs imputation, `log1p` and scaling; trees don't. Reviewer labels get `sample_weight=3`.

### 2.10 SHAP (`meta/explain.py`)
`model.predict(row, pred_contrib=True)` returns one contribution per feature plus a bias, in log-odds, and they **sum exactly** to the model's raw output (we verified 5.7253 = 5.7253). Positive pushes toward "issue".

### 2.11 Thread-safe events → SSE (`events.py`, `api/batches.py`)
The runner is a normal thread; SSE clients are asyncio coroutines. asyncio queues aren't thread-safe, so `publish` calls `loop.call_soon_threadsafe(queue.put_nowait, event)`, which asks the event loop to do the put. History is copied and the subscriber registered **under the same lock**, so no event can fall between replay and live. SSE format: `event: <type>\ndata: <json>\n\n`.

### 2.12 The scan reducer (`frontend/src/lib/scan.ts`)
`(state, event) → state` with no side effects. Replaying the same events always rebuilds the same picture. That's why a reconnect works (the server replays history and the hook resets on `batch_start`), and why it's unit-testable without a browser.

### 2.13 The hero specimens (`pages/landing/Specimens.tsx`, `scripts/hero_specimens.py`)
- **Nothing is hand-drawn.** An offline script runs the live pipeline (same checks, shipped v1 meta-models) on four photos and exports landmarks, boxes, measurements, reasons, P(issue) and the Grad-CAM heatmap as JSON/PNG. One result is a genuine miss (a soft portrait scored 0.10): the page uses it to explain the audit sample.
- **Real CV in the browser:** each photo is drawn to a canvas, converted to grey, and run through a Sobel filter (`lib/sobel.ts`: `Gx`, `Gy` 3×3 kernels, magnitude `√(Gx²+Gy²)`, normalised and gamma-lifted).
- **One number animates everything:** `--p` (scan progress) is written on the strip each frame. Each panel computes its reveal in CSS: `--r: clamp(0, calc(var(--p) * 4 - i), 1)`, used by `clip-path: inset(0 calc((1 - var(--r)) * 100%) 0 0)`. Hover sets `--r: 1 !important` to hold the machine view. No React re-renders.
- **Aspect ratio matters:** the script centre-crops every photo to 4:5, so overlays stored in 0–1 coordinates line up exactly with the image.

### 2.13b The lens (`components/scan/Lens.tsx`)
A grey, dimmed photo plus a full-colour copy scaled ×1.8 with `transform-origin` at the lens centre (that point stays fixed while the rest grows), then clipped with `clip-path: circle(18% at var(--lx) var(--ly))`. The lens path is a Lissajous curve (two sines at different speeds). Motion's `useAnimationFrame` writes `--lx/--ly` straight onto the element, so 60 fps causes zero React renders.

### 2.13c Internationalisation (`src/i18n`, i18next)
- **Standard stack:** `i18next` (core), `react-i18next` (`useTranslation`, `<Trans>`), `i18next-browser-languagedetector`. Copy lives in JSON per language, the format translation platforms (Crowdin, Lokalise, Phrase) import and export.
- **Detection:** saved choice (localStorage `argus.locale`) → `navigator.languages` (the visitor's OS/region setting) → a custom `timeZone` detector (Asia/Tokyo ⇒ ja) → fallback `en`. `convertDetectedLanguage` turns `ja-JP` into `ja`.
- **Plurals:** CLDR rules via suffixes: English `ready_one` / `ready_other` (+ `scan_zero`), Japanese only `_other`. The component passes `count`; i18next picks the form.
- **Rich text:** `<Trans i18nKey="footer.built" components={{ portfolio: <a …/> }} />` keeps the link inside the sentence, so each language decides word order. (Tag names must not be HTML void elements: `<link>` rendered an empty anchor.)
- **Safety nets:** typed keys (`i18next.d.ts`), a test that en.json and ja.json have the same keys (ignoring plural suffixes), and a browser check that no page renders a raw key or `{{placeholder}}`.
- **Lists/objects:** `t('marquee', { returnObjects: true })` returns typed arrays/objects; dynamic lookups (feature names from the API) go through `lib/labels.ts`, which falls back to the raw key.

### 2.13d Studio theme by CSS-variable scope (`index.css → .studio`)
Tailwind v4 utilities read CSS variables (`bg-ink` = `var(--color-ink)`). Redefining those variables on `.studio` re-themes every component inside the studio, with no prop drilling and no duplicate classes, while the landing page keeps the monochrome values. Data colours were checked with a colour-vision-deficiency validator (lightness band, chroma, CVD ΔE, 3:1 contrast) against the studio surface.

### 2.13e Per-100 squares (`lib/metrics.ts → per100`)
Largest-remainder rounding: floor every share, then hand the leftover squares to the biggest fractional parts, so the four groups always add up to exactly 100.

### 2.13f Waking the free backend (`components/studio/BackendGate.tsx`, `lib/api.ts → prewarm`)
The backend scales to zero, so its first request after idle takes about a minute. `BackendGate` wraps the studio's `<Outlet />`. It runs a React Query on `/api/health` with `retry: true` (every 2 s), and Cloud Run only answers once the lifespan has loaded every model, so one success means the studio is ready. `staleTime: Infinity` means it gates once per visit. The wake screen appears only after 700 ms, so a warm backend never flashes it, and it explains why the wait happens (free instance, models loading). `StudioLink` calls `prewarm()` on hover or focus: one fire-and-forget health request per page load, so the instance is already booting when the click lands, while an ordinary landing visit never wakes it. `API_BASE` reads `import.meta.env.VITE_API_URL`: empty in Docker and dev (same origin), the Cloud Run URL on Vercel.

### 2.13g Wake screen and offline pages
While `/api/health` is pending, `BackendGate` shows Argus "talking" in a speech bubble: lines in `wake.lines`, typed out character by character (instant with reduced motion), one every 8 s, ending on the last. Below it a shimmering skeleton shows the shape of the screen to come. Routes with `handle.offline: true` (guide, flowchart) skip the gate, so the bubble links to them, and the guide calls `prewarm()` on mount.

### 2.13h 3D use-case cards (`UseCaseCard`)
Pointer position across the card (−0.5…0.5) goes through `useTransform` to ±12° and through `useSpring`, which gives `rotateX/rotateY`. The parent sets `perspective`, the card `preserve-3d`, and the children sit at different `translateZ` (drawing 24px, text 36px, detection box 60px), so they separate as the card tilts. It's mouse only; touch and reduced motion stay flat. The box shows on hover/focus, or always on `(hover: none)` screens.

### 2.14 Cost-optimal threshold (`frontend/src/lib/metrics.ts → bestThreshold`)
`cost = false_alerts + missCost × missed`. Only thresholds equal to an observed score can change any outcome, so trying each one finds the exact optimum. Ties prefer the higher threshold (fewer flags).

### 2.15 Audit sample (`runner.py → _pick_audit_sample`)
Without it, a reviewer only sees flagged images, so missed issues are invisible and recall can't be measured. 10% of unflagged images (at least one) join the queue, seeded by batch id for reproducibility.

---

## Part 3: Bugs we hit (great interview stories)

1. **Segfault (exit 139) from two OpenMP runtimes.** PyTorch and LightGBM each bundle `libomp` on macOS. Bisecting showed: LightGBM imported before torch → crash; a joblib-loaded LightGBM model → crash even on the main thread, because unpickling rebuilds the booster with "all cores" threads. Fix (`app/__init__.py`): `OMP_NUM_THREADS=1` before any import, torch imported first, `torch.set_num_threads(4)` explicitly, LightGBM `n_jobs=1`. The `shap` package's extension also crashed, so we switched to LightGBM's built-in TreeSHAP.
2. **Timestamp faked sharpness.** Global Laplacian variance was dominated by the burned-in stamp → tiled median (2.1).
3. **Overexposure lied about labels.** A multiplicative gain turned bright concrete pure white at "mild" severity → blend toward white instead.
4. **Enum names vs values.** SQLAlchemy's Enum stored `'PORTRAIT'`; raw SQL filtered `'portrait'` and silently matched nothing (retraining saw 0 human labels). Caught by the end-to-end test → `sa_type=String`.
5. **Grad-CAM `.grad` was None.** Indexing the hooked tensor (`act[0]`) before reading `.grad` creates a new view without the retained gradient → read the grad from the original tensor.
6. **Stale counts on the Scan page.** The batch query stopped polling when the SSE stream ended, before the audit sample was committed → poll until the *server* reports `done`.
7. **`libEGL.so.1` missing in Docker and CI.** MediaPipe's native library links against EGL/GLES even for CPU inference; slim images and CI runners don't ship it. Found by running the container locally before deploying → `libegl1 libgles2` in the Dockerfile and CI.
8. **Permission denied on `/app/data` with docker-compose.** A named volume mounted on a path that doesn't exist in the image is created root-owned, and the app runs as uid 1000 → create `/app/data` in the image as the app user.
