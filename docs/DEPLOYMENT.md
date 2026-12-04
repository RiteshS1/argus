# Deployment: how Argus gets from your laptop to a public URL

## The big picture
```
your repo ──(deploy/deploy_hf.sh)──► Hugging Face Space (git repo) ──► HF builds the Dockerfile ──► container on port 7860 ──► https://<user>-argus.hf.space
```
A **Hugging Face Space** is a git repository that HF builds and runs for you. With `sdk: docker` in the Space's README header, HF runs `docker build` on our `Dockerfile` and starts the container. The free **CPU basic** tier gives 2 vCPU and 16 GB RAM, which is enough for PyTorch, EasyOCR and MediaPipe on CPU (most free hosts offer 512 MB, too small for torch).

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

## Known limitations of the free Space
- **Ephemeral disk:** uploads, reviews and retrained models reset on restart; the seed models and demo batches are rebuilt automatically. For persistence, attach HF persistent storage and set `ARGUS_DATA_DIR`/`ARGUS_META_DIR` to `/data/...`, or point `ARGUS_DATABASE_URL` at a hosted Postgres (e.g. Neon).
- **Sleeps after inactivity:** the first request after a sleep waits for the container to start.
- **CPU only:** ~0.1–0.3 s per image; fine for 100-image batches.

## CI (`.github/workflows/ci.yml`)
Every push runs: backend lint + tests (with CPU torch), frontend lint + tests + type-checked build, and a full Docker build. A red CI means don't deploy.
