#!/usr/bin/env bash
# Deploy Argus to Google Cloud Run.
#
#   Usage:  deploy/deploy_cloudrun.sh <gcp-project-id> [region]
#   Env:    FRONTEND_URL  the public site (Vercel). The API accepts browser calls
#                         from it, and page visits to Cloud Run redirect to it.
#   Needs:  gcloud CLI, `gcloud auth login`, billing enabled, and the Run,
#           Cloud Build and Artifact Registry APIs enabled (see docs/DEPLOYMENT.md).
#
# 1. Cloud Build builds the Dockerfile *in Google's cloud* (our machine never
#    uploads the multi-GB image) and pushes it to Artifact Registry.
# 2. Cloud Run runs that image as a scale-to-zero HTTPS service.
set -euo pipefail

PROJECT="${1:?usage: deploy/deploy_cloudrun.sh <gcp-project-id> [region]}"
REGION="${2:-us-central1}"
REPO="argus"
FRONTEND_URL="${FRONTEND_URL:-https://argusproject.vercel.app}"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/${REPO}/argus:$(git rev-parse --short HEAD)"

cd "$(git rev-parse --show-toplevel)"
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Commit your changes first: the image tag is the git commit." >&2
  exit 1
fi

# Artifact Registry repository that stores our images (create once).
gcloud artifacts repositories describe "$REPO" --location "$REGION" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud artifacts repositories create "$REPO" --repository-format docker \
       --location "$REGION" --project "$PROJECT" --description "Argus images"

# Build remotely on the default machine (e2-standard-2): it's the only one
# covered by Cloud Build's 2,500 free build-minutes a month. It's slower than
# a bigger machine (torch + EasyOCR are heavy), hence the 60-min timeout.
gcloud builds submit --project "$PROJECT" --tag "$IMAGE" --timeout 60m .

# Why each flag:
#   --memory 4Gi --cpu 2     PyTorch + EasyOCR + MediaPipe need ~2-3 GB
#   --max-instances 1        the SSE event bus and SQLite live in one process
#   --min-instances 0        scale to zero when idle (no cost when unused)
#   --no-cpu-throttling      keep CPU between requests: the batch runner is a
#                            background thread that would otherwise freeze
#   --port 7860              the port our container listens on
#   ARGUS_CORS_ORIGINS       lets the Vercel-hosted frontend call this API
#   ARGUS_FRONTEND_URL       Cloud Run URLs redirect visitors to the Vercel site
#                            (^@^ makes @ the env-var separator instead of a comma)
gcloud run deploy argus --project "$PROJECT" --region "$REGION" --image "$IMAGE" \
  --port 7860 --memory 4Gi --cpu 2 --min-instances 0 --max-instances 1 \
  --no-cpu-throttling --timeout 3600 --allow-unauthenticated \
  --update-env-vars "^@^ARGUS_CORS_ORIGINS=${FRONTEND_URL}@ARGUS_FRONTEND_URL=${FRONTEND_URL}"

gcloud run services describe argus --project "$PROJECT" --region "$REGION" --format 'value(status.url)'
