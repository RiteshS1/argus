# Interview guide: Argus

How to pitch the project, then likely questions from basic to advanced, with answers in your own voice. Don't memorise the answers: understand them well enough to say them differently. Every answer points at the code so you can re-check.

---

## 1. The 60-second pitch
> "Argus is a batch image QA tool with a human in the loop. You upload 10–100 photos, either portraits or inspection shots of concrete. A Python pipeline scores each one with classical CV for sharpness, exposure and noise, MediaPipe face landmarks for closed eyes and badly framed faces, EasyOCR to verify a capture timestamp, and a fine-tuned MobileNetV3 for cracks with Grad-CAM heatmaps. A LightGBM meta-model combines those features into one issue probability and flags images above a threshold. Reviewers confirm or reject flags, plus a random audit sample of unflagged images so we can measure what we miss. Their decisions retrain the model. A metrics lab shows the precision–recall trade-off and recommends the threshold with the lowest cost, given how expensive a missed case is versus a false alert. It's FastAPI and React with a live lens-scan view over Server-Sent Events and a bilingual (English/Japanese) interface, deployed as one Docker image on Google Cloud Run."

**Numbers to quote:**
- Crack classifier on 4,058 held-out images: precision 0.9985, recall 0.998. This dataset is known to be easy, so the interesting part is the system around it.
- Meta-model v1 (5-fold CV): portrait AUC 0.872, inspection AUC 0.933. LightGBM ties the logistic-regression baseline on synthetic data, and I can explain why (see Q-A6).
- 33 backend tests, including end-to-end upload → review → retrain, and 8 frontend tests.

---

## 2. Basic questions

**Q-B1. What's the difference between precision and recall?**
Precision: of everything we flagged, how much was really bad, TP/(TP+FP). Recall: of everything that was really bad, how much we caught, TP/(TP+FN). Raising the threshold usually raises precision (fewer, surer flags) and lowers recall (more misses). *Code: `frontend/src/lib/metrics.ts`.*

**Q-B2. What are false alerts and missed cases, and which is worse?**
A false alert is a false positive: we flagged a fine image, which wastes reviewer time. A missed case is a false negative: we passed a bad image, which might ship a defective photo or miss a structural crack. Usually misses are worse, but it's a business decision. That's why the metrics lab has a cost slider instead of hard-coding it.

**Q-B3. What does the confusion matrix show?**
The four outcomes: caught issues (TP), false alerts (FP), missed issues (FN), correctly passed (TN). Every metric (precision, recall, F1, accuracy) is a ratio of these four numbers.

**Q-B4. Why Python for the backend when you know Node?**
The CV/ML ecosystem (OpenCV, PyTorch, scikit-learn, LightGBM, MediaPipe) is Python-first. FastAPI gives me what Express does plus type-checked request validation and automatic OpenAPI docs.

**Q-B5. What is a Laplacian, and why does it measure blur?**
A second-derivative filter that responds to rapid intensity changes (edges). Sharp images have strong edges, so the response has high variance; blur smooths edges and the variance collapses. *`pipeline/quality.py`.*

**Q-B6. What is OCR used for here?**
Inspection photos need a legible capture timestamp to count as evidence. EasyOCR finds the text, and a tolerant regex checks for a valid date, because OCR often misreads ":" as "." or "*". *`pipeline/ocr.py`.*

**Q-B7. What is transfer learning?**
Start from a network pre-trained on a big dataset (ImageNet), replace the final layer for my task (one crack logit), and fine-tune. The early layers already know edges and textures, so a few thousand images and three epochs are enough.

**Q-B8. Why split data into train, validation and test?**
Train fits the weights; validation picks the best epoch; test is touched once at the end for an honest number. If you tune on the test set, its score stops meaning anything.

**Q-B9. What does `uv.lock` do?**
Pins the exact version and hash of every package, so my Mac, CI and Docker install identical environments.

**Q-B10. How does the frontend talk to the backend in dev vs production?**
Dev: Vite proxies `/api` to FastAPI, so the browser sees one origin and needs no CORS config. Prod: FastAPI serves the built React files *and* the API from the same origin, so the code is identical in both.

---

## 3. Intermediate questions

**Q-I1. Why a meta-model instead of just the rule thresholds?**
Each rule looks at one number in isolation. Real signal is in combinations: noise inflates the sharpness score, dark images lose landmarks, a stamp looks like text. A tree ensemble learns those interactions from labels, and it keeps improving as reviewers add labels. The rules stay for human-readable reasons.

**Q-I2. Why LightGBM, and why compare against logistic regression?**
Gradient-boosted trees are the strongest default for small tabular data. They handle NaN natively (no face → no eye ratio), need no scaling and capture interactions. The baseline keeps me honest: if a simpler model scores the same under identical cross-validation, the complexity isn't justified. *`meta/train.py`.*

**Q-I3. How do you evaluate a model on only 500 rows?**
Stratified 5-fold cross-validation with out-of-fold predictions: each row is scored by a model that never saw it, and every fold keeps the issue/OK ratio. I report ROC-AUC, average precision (better when positives are rare) and Brier score (calibration).

**Q-I4. What's the cold-start problem and how did you solve it?**
A human-in-the-loop model has no labels on day one. I generated a synthetic seed set: clean images damaged with known severities, so the ground truth is known. I deliberately included borderline severities and 5% label noise, so metrics are realistic.

**Q-I5. Why do you need an audit sample?**
Reviewers only see flagged images, so missed issues are invisible. Recall would be unmeasurable, and retraining would only learn from flagged examples (selection bias). 10% of unflagged images go to review anyway. *`runner.py → _pick_audit_sample`.*

**Q-I6. How does the threshold recommendation work?**
Cost = false alerts + (miss cost × missed). Only thresholds equal to an observed score change the outcome, so I evaluate each one and pick the minimum. If misses cost 10× more, the optimum threshold drops: you accept more false alerts to catch more issues.

**Q-I7. What is Grad-CAM?**
It back-propagates the crack logit to the last conv layer, averages each channel's gradient into an importance weight, and takes a ReLU'd weighted sum of the activation maps. That gives a heatmap of the pixels that pushed toward "crack". It shows the model looks at the crack, not the timestamp. *`pipeline/defects.py`.*

**Q-I8. What is SHAP, and what does it tell a reviewer?**
Shapley values split one prediction into per-feature contributions that sum exactly to the output. The reviewer sees "sharpness 2.1 pushed strongly toward issue". For a cut-off portrait we saw the *missing* face measurements push the score up: the model learned that "no face found" is itself a signal.

**Q-I9. Why Server-Sent Events rather than WebSockets or polling?**
Progress is one-way (server → browser), and SSE is plain HTTP with automatic reconnection in the browser's EventSource. Polling would add latency and load. WebSockets would be needed only for two-way traffic.

**Q-I10. How do you keep training and inference consistent?**
The same function computes features in both: `analyze()` is used by the live runner and the seed script. Crack preprocessing (`eval_transform`) lives in one module imported by both training and inference. Training/serving skew is a classic silent bug.

**Q-I11. How did you avoid data leakage?**
A hash-based split of the crack dataset: the classifier trains on "train"; the synthetic seed set and demo images come only from "holdout". Otherwise the meta-model would see unrealistically perfect crack scores.

**Q-I12. Why store features in long format?**
One row per (image, feature, value): a new check adds new names with no migration. A conditional-aggregation SQL query pivots to one row per image for training. *`meta/features.py`.*

---

## 4. Advanced questions

**Q-A1. Tell me about the hardest bug.**
Segfaults (exit 139) with no Python traceback. I bisected: each model worked alone; LightGBM imported before torch crashed; then even loading a pickled LightGBM model crashed. Root cause: PyTorch and LightGBM ship separate OpenMP runtimes on macOS, and two active thread pools crash. LightGBM starts one when it rebuilds a booster from a pickle. Fix: set `OMP_NUM_THREADS=1` before any native import, import torch first, give torch its threads back explicitly, and run LightGBM single-threaded (it scores one row at a time, so nothing is lost). *`app/__init__.py`.*

**Q-A2. How is the runner thread-safe?**
One worker thread (`max_workers=1`): batches are processed FIFO, and models are never called concurrently (MediaPipe/torch inference isn't guaranteed thread-safe). Each thread uses its own DB session. Swapping the active meta-model after retraining happens under a lock. Events cross from the thread to asyncio via `call_soon_threadsafe`.

**Q-A3. How would you scale this to 10,000 images an hour?**
- Move the runner to a task queue (Celery/RQ/arq on Redis) with separate GPU/CPU worker processes.
- Swap the in-memory event bus for Redis pub/sub so every web process can stream any batch.
- Batch inference (stack images into one tensor), export the CNN to ONNX/TensorRT.
- Store images in object storage (S3), Postgres with Alembic migrations.
- Autoscale workers on queue depth.

**Q-A4. Your crack model has 99.8% recall. Should I trust it in production?**
Not blindly. The public dataset is clean, centred 227 px crops, which is easier than real site photos (shadows, stains, joints, different cameras). I'd collect a real labelled sample, check calibration, watch for drift (brightness and sharpness distributions vs. training), and rely on the audit sample to keep measuring recall live.

**Q-A5. Are the meta-model's probabilities calibrated?**
Partly. I report the Brier score, but LightGBM isn't guaranteed calibrated and human labels are up-weighted 3×. A next step is isotonic or Platt calibration on out-of-fold scores, which matters because the cost-based threshold assumes probabilities mean what they say.

**Q-A6. LightGBM only tied the baseline. Isn't that a failure?**
It's an honest finding. The synthetic issues are mostly single-feature, monotonic effects ("lower sharpness = worse"), which is exactly what logistic regression handles. Trees win when interactions matter, which real reviewer labels bring. The versions table compares both on every retrain, so the choice stays evidence-based.

**Q-A7. What biases does the feedback loop introduce?**
Selection bias (only flagged images get labels), mitigated by the audit sample. Reviewer bias and disagreement, mitigated by label noise in training and, next, double-review of a subset plus measuring inter-rater agreement. Feedback loops: a model that stops flagging something stops getting labels for it, which the audit sample also counters.

**Q-A8. Why are enum columns stored as strings?**
SQLAlchemy's default Enum type stores the member *name* (`PORTRAIT`). My raw-SQL pivot filtered on the *value* (`portrait`) and silently matched nothing, so retraining saw zero human labels. The end-to-end test caught it. Plain strings keep ORM and raw SQL consistent.

**Q-A9. Why one Docker image with a multi-stage build?**
Stage 1 (Node) builds the React app; stage 2 (python-slim) gets only the static output. The image never contains Node or node_modules. Linux installs torch from PyTorch's CPU index (no 2.5 GB of CUDA). Model weights are baked in so cold starts are fast. It runs as uid 1000, which is what HF Spaces requires.

**Q-A10. What would you improve next?**
Probability calibration; Alembic migrations; persistent storage on the Space; a real (non-synthetic) labelled set; inter-rater agreement; drift monitoring; face clustering with embeddings; batch inference; auth and multi-reviewer support.

---

## 4b. Frontend questions (after the redesign)
**What is the hero actually showing?** Four real photos and Argus's real output on them. An offline script runs the production pipeline and exports landmarks, boxes, scores and the Grad-CAM heatmap. The edge maps are a Sobel filter I wrote, running in the browser on a canvas. One photo is a real miss (a blurry portrait the model passed), which explains the audit sample better than a perfect demo would.

**How is the scan animated cheaply?** One CSS variable (`--p`, 0–1) is written per frame outside React. Each panel derives its own reveal with `clamp(0, calc(var(--p) * 4 - index), 1)` and uses it in a `clip-path`, so the browser does the rest. Hover overrides it with `!important` to hold the view.

**How does the lens magnify without a canvas?** Two copies of the image. The top copy is scaled with `transform-origin` at the lens centre and clipped to a circle with `clip-path`. Position is two CSS variables written every animation frame, outside React.

**How is internationalisation done?** With i18next and react-i18next, the standard in React teams. Copy lives in JSON per language, with typed keys so a typo fails the build. A unit test also fails if Japanese is missing a key. Detection runs: saved choice, then `navigator.languages` (which reflects the visitor's OS and region), then a small custom detector that treats the Tokyo time zone as a hint, then English. Plurals use CLDR rules (`_one`/`_other`; Japanese has no plural forms). Sentences with links use `<Trans>`, so translators control word order. I first wrote a hand-rolled typed-dictionary version, then migrated to i18next with a codemod, because a standard tool is what translators and other engineers already know.

**Why three animation libraries?** Each does one job. Motion handles component state (hover, accordions, route changes, layout animation of the language pill). Lenis does smooth scrolling. GSAP ScrollTrigger is used only where scroll position must drive a pinned sequence. Lenis runs on GSAP's ticker so they share one clock.

**Accessibility?** Every animation checks `prefers-reduced-motion`: Lenis and pinning switch off and the 3D scene renders once. Tooltips open on focus as well as hover and are linked with `aria-describedby`. `<html lang>` follows the locale.

**How did you make the metrics readable for non-ML people?** The same (score, label) pairs are shown four ways: sentences led by numbers ("25 real problems slip through"), 100 coloured squares, a mirrored histogram showing how well the score separates good from bad, and the cost curve whose minimum is the suggested threshold. Colours always mean the same outcome, and they were checked for colour-blind separation.

**Why is the frontend on Vercel and the API on Cloud Run?** To stay free without a slow first visit. Cloud Run scales to zero, so after idle the first request boots the container: about a minute, measured from the logs (58 s to download the image and import PyTorch, EasyOCR and MediaPipe, plus 9 s to load the models). When FastAPI also served the HTML, even the landing page waited that long. Keeping one instance warm would cost about $100 a month. So the static site moved to Vercel's CDN, which loads in about a second, and only the studio needs the backend. The studio gates on `/api/health` and says honestly what's happening: a free instance is waking and loading models. Hovering "Open the studio" pre-warms it. The cost is one CORS allow-list (`ARGUS_CORS_ORIGINS`) and a build-time `VITE_API_URL`. Builds use Cloud Build's free default machine.

## 5. Questions to ask *them*
- How do you currently decide the threshold between false alerts and missed cases, and who owns that decision?
- How are human review labels fed back into your models, and how do you handle reviewer disagreement?
- What does your monitoring look like for drift in production images?
