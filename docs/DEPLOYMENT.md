# Deployment: how Argus gets from your laptop to a public URL

## The big picture
```
frontend/ ──(vercel deploy --prod)──► Vercel CDN (static site) ──► https://argusproject.vercel.app
                                            │ fetch / EventSource (CORS)
your repo ──(deploy/deploy_cloudrun.sh)──► Cloud Build ──► Artifact Registry ──► Cloud Run (API + models) ──► https://argus-….run.app
```
**Why two hosts:** Cloud Run scales to zero, and a cold start takes about a minute (download the ~1.5 GB image, import PyTorch/EasyOCR/MediaPipe, load the models; measured from the Cloud Run logs: 58 s to start the process + 9 s lifespan). When FastAPI also served the HTML, even the landing page waited that minute. Now the static site loads from Vercel's CDN in about a second, and only the studio needs the backend. The studio shows a "Waking up the models" screen (`BackendGate`) until `/api/health` answers, and hovering any "Open the studio" link pre-warms the backend. Both hosts stay on free tiers.
The same Docker image runs anywhere; only the host changes. **Google Cloud Run** is the live target. It runs any container as an HTTPS service, scales to zero when idle and has a monthly free tier. **Hugging Face Spaces** was the original plan, but HF now requires a PRO subscription for Docker Spaces, so `deploy_hf.sh` stays only for PRO accounts.

## Deploy to Google Cloud Run (primary)
One-time setup (account owner): create a GCP project with billing, set a budget alert, install the CLI (`brew install --cask gcloud-cli`), then:
```bash
gcloud auth login && gcloud config set project <project-id>
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
```
Deploy (only committed code; the image is tagged with the git commit):
```bash
deploy/deploy_cloudrun.sh <project-id> [region]      # default region us-central1
```
What it does:
1. **Artifact Registry** repo `argus` (created once) stores images.
2. **`gcloud builds submit`** uploads the source (filtered by `.gcloudignore`) and builds the Dockerfile on Google's machines, so nothing multi-GB is uploaded from your laptop. `.gcloudignore` matters: without it gcloud applies `.gitignore`, which would drop the committed model weights in `models/`.
3. **`gcloud run deploy`** with deliberate flags:

| Flag | Why |
|---|---|
| `--memory 4Gi --cpu 2` | PyTorch + EasyOCR + MediaPipe need ~2–3 GB |
| `--max-instances 1` | The SSE event bus and SQLite live inside one process; a second instance wouldn't see the first one's batches |
| `--min-instances 0` | Scale to zero: no cost while idle; the first request after idle cold-starts (~1 min; the studio shows a wake screen) |
| `--no-cpu-throttling` | By default Cloud Run only gives CPU *during* requests; our batch runner is a background thread and would freeze |
| `--port 7860` | The port the container listens on (Cloud Run's default is 8080) |
| `--timeout 3600` | Allows long-lived SSE connections |
| `--allow-unauthenticated` | Public demo URL |

**Builds are free:** the script uses Cloud Build's default machine (`e2-standard-2`), the only one covered by the 2,500 free build-minutes a month. A bigger `--machine-type` builds faster but is billed from the first minute.

**Cost:** with `--no-cpu-throttling`, billing counts the time an instance is *up* (not just per request). Scale-to-zero keeps idle cost at zero; light portfolio traffic usually stays inside the free tier. The budget alert is the safety net.

**State:** Cloud Run's disk is in-memory and per-instance, so uploads, reviews and retrained models reset when the instance scales to zero (seed models and demos are rebuilt on start). For persistence, set `ARGUS_DATABASE_URL` to a hosted Postgres (e.g. Cloud SQL or Neon) and store uploads in a Cloud Storage bucket.

## (Alternative) Hugging Face Spaces, PRO accounts only
A Space is a git repo HF builds and runs; `sdk: docker` in the Space README header tells HF to build our Dockerfile. `deploy/deploy_hf.sh <hf-username>` still works once the account has PRO.

## What the Dockerfile does (multi-stage build)
1. **Stage `frontend` (node:22-slim):** `npm ci` from the lockfile, `npm run build` → static files in `dist/`.
2. **Stage `runtime` (python:3.12-slim):**
   - installs the system libraries OpenCV/LightGBM need (`libgl1`, `libglib2.0-0`, `libgomp1`);
   - creates user `argus` with uid 1000 (HF Spaces runs containers as uid 1000);
   - `uv sync --frozen --no-dev`: exact locked versions, CPU-only torch on Linux, no test tools;
   - copies the code, trained weights (`models/`) and the built frontend from stage 1;
   - **bakes in** the MediaPipe face model and EasyOCR weights, so cold starts don't download ~100 MB;
   - starts `uvicorn app.main:app --host 0.0.0.0 --port 7860`.

Layer order matters: dependency manifests are copied *before* the source code, so Docker reuses the cached `npm ci` / `uv sync` layers when only code changes.

## Run it locally first
```bash
docker build -t argus:local .
docker run --rm -p 7860:7860 argus:local      # → http://localhost:7860
docker compose up --build                     # same app, but on PostgreSQL
```

## Deploy to Hugging Face (one time setup + one command)
1. Create a **write** token: https://huggingface.co/settings/tokens
2. Log in once (in this terminal, type it with the `!` prefix so it runs here):
   ```bash
   ! uvx --from huggingface_hub hf auth login
   ```
3. Deploy (only committed code is uploaded; the script refuses to run with uncommitted changes):
   ```bash
   deploy/deploy_hf.sh <your-hf-username>
   ```
4. Watch the build logs at `https://huggingface.co/spaces/<user>/argus?logs=build` (first build ≈ 5–10 min).
5. Open `https://huggingface.co/spaces/<user>/argus` and click **Try the demo**.

### What `deploy_hf.sh` does
- `git archive HEAD`: exports exactly the committed files (no `.venv`, `node_modules`, `data/`, secrets);
- swaps in `deploy/huggingface/README.md`, whose YAML header (`sdk: docker`, `app_port: 7860`) tells HF how to build and expose the app;
- `hf repos create … --exist-ok`, then `hf upload`: large binary files (weights, images) are handled by HF's storage backend automatically.

## Configuration (12-factor: config via environment)
| Variable | Default | Purpose |
|---|---|---|
| `ARGUS_DATABASE_URL` | SQLite in `data/` | e.g. `postgresql+psycopg://user:pass@host:5432/argus` |
| `ARGUS_AUDIT_FRACTION` | `0.10` | share of unflagged images sent to review |
| `ARGUS_MAX_BATCH_FILES` | `100` | upload limit |
| `ARGUS_DATA_DIR`, `ARGUS_META_DIR` | repo paths | where uploads/DB and meta-models live |
| `ARGUS_CORS_ORIGINS` | empty (same origin only) | comma-separated frontend origins allowed to call the API; the deploy script sets the Vercel URL |
| `ARGUS_FRONTEND_URL` | empty (serve the built app) | the public site; page visits to the API host redirect there, so there's one front door. The deploy script sets the Vercel URL |
| `VITE_API_URL` (frontend, Vercel env) | empty (same origin) | the backend's URL, baked in at build time |

## Deploy the frontend to Vercel
One time (done): `vercel login`, then in `frontend/`: `vercel project add argus-ai`, `vercel link --project argus-ai`, `vercel env add VITE_API_URL production` (value: the Cloud Run URL).
Each release, from `frontend/`: `vercel deploy --prod`. `vercel.json` sets the Vite build output (`dist/`) and the SPA fallback (every path → `index.html`, so `/app/...` survives a refresh). The Docker image still contains the built frontend (so `docker run` works locally), but on Cloud Run `ARGUS_FRONTEND_URL` makes every non-API path redirect to the Vercel site. The Vercel project's domain is `argusproject.vercel.app` (set in Vercel's settings).

## Known limitations of the free Space
- **Ephemeral disk:** uploads, reviews and retrained models reset on restart; the seed models and demo batches are rebuilt automatically. For persistence, attach HF persistent storage and set `ARGUS_DATA_DIR`/`ARGUS_META_DIR` to `/data/...`, or point `ARGUS_DATABASE_URL` at a hosted Postgres (e.g. Neon).
- **Sleeps after inactivity:** the first request after a sleep waits for the container to start.
- **CPU only:** ~0.1–0.3 s per image; fine for 100-image batches.

## CI (`.github/workflows/ci.yml`)
Every push runs: backend lint + tests (with CPU torch), frontend lint + tests + type-checked build, and a full Docker build. A red CI means don't deploy.
