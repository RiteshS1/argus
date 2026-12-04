# syntax=docker/dockerfile:1
#
# Argus: one image that serves the React app and the FastAPI API on port 7860
# (the port Hugging Face Spaces expects).
#
# Multi-stage build: stage 1 uses Node to compile the frontend; stage 2 is a
# slim Python image that receives only the compiled static files. Node,
# node_modules and build tools never reach the final image.

# ── Stage 1: build the frontend ─────────────────────────────────────────
FROM node:22-slim AS frontend
WORKDIR /build
# Copy the manifests first: Docker caches this layer, so `npm ci` only re-runs
# when dependencies change, not on every source edit.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── Stage 2: the Python runtime ─────────────────────────────────────────
FROM python:3.12-slim AS runtime

# libgl1 + libglib2.0-0: needed by the OpenCV build MediaPipe pulls in.
# libegl1 + libgles2: MediaPipe's native task library links against EGL/GLES
#   even when inference runs on CPU (startup fails with "libEGL.so.1" without them).
# libgomp1: the OpenMP runtime used by LightGBM and torch on Linux.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       libgl1 libglib2.0-0 libegl1 libgles2 libgomp1 curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.13.6 /uv /usr/local/bin/uv

# HF Spaces runs containers as a non-root user with uid 1000. Create it and
# give it /app, so the app can write its SQLite DB, uploads and new models.
RUN useradd --create-home --uid 1000 argus
WORKDIR /app
RUN chown argus:argus /app
USER argus
# Create the data dir as `argus` *in the image*: a Docker volume mounted here
# inherits this ownership. Otherwise Docker creates the mount point as root
# and the app can't write uploads ("Permission denied: /app/data/uploads").
RUN mkdir -p /app/data

ENV PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/backend/.venv/bin:$PATH"

# Install Python dependencies from the lockfile (exact versions, CPU torch).
# --no-dev skips pytest/ruff; --frozen fails if the lockfile is out of date.
COPY --chown=argus:argus backend/pyproject.toml backend/uv.lock backend/.python-version backend/
RUN cd backend && uv sync --frozen --no-dev --no-install-project

# Application code, trained weights and demo images.
COPY --chown=argus:argus backend/ backend/
COPY --chown=argus:argus models/ models/
COPY --chown=argus:argus --from=frontend /build/dist frontend/dist

# Bake the downloadable models into the image, so a container starts in
# seconds instead of downloading ~100 MB on every cold start.
RUN curl -fsSL -o models/face_landmarker.task \
      https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task \
    && cd backend && python -c "import easyocr; easyocr.Reader(['en'], gpu=False, model_storage_directory='/app/models/easyocr', verbose=False)"

EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
    CMD curl -fs http://localhost:7860/api/health || exit 1

WORKDIR /app/backend
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
