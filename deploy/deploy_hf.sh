#!/usr/bin/env bash
# Deploy Argus to a Hugging Face Docker Space.
#
#   Usage:  deploy/deploy_hf.sh <hf-username>
#   Needs:  `uvx --from huggingface_hub hf auth login` (a write token) done once.
#
# Steps
# 1. `git archive HEAD` exports exactly the committed files: no local data,
#    no .venv, no node_modules, nothing uncommitted can leak into the Space.
# 2. Swap in the Space README: HF reads its YAML front-matter (sdk: docker,
#    app_port: 7860) to know how to build and expose the app.
# 3. Create the Space if missing, then upload. HF builds the Dockerfile itself.
set -euo pipefail

USER_NAME="${1:?usage: deploy/deploy_hf.sh <hf-username>}"
SPACE="${USER_NAME}/argus"
HF="uvx --from huggingface_hub hf"

cd "$(git rev-parse --show-toplevel)"
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Commit or stash your changes first: only committed code is deployed." >&2
  exit 1
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT  # always clean up the temp folder

git archive HEAD | tar -x -C "$STAGE"
cp deploy/huggingface/README.md "$STAGE/README.md"

$HF repos create "$SPACE" --repo-type space --space-sdk docker --exist-ok
$HF upload "$SPACE" "$STAGE" . --repo-type space \
  --commit-message "Deploy $(git rev-parse --short HEAD)"

echo "Deployed. Build logs: https://huggingface.co/spaces/${SPACE}?logs=build"
