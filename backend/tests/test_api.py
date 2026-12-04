"""End-to-end API test: demo batch → pipeline → review → metrics → retrain.

Runs the real models on real demo images inside an isolated temp directory
(fresh SQLite DB, uploads and a copy of the meta-models), so the repo is
never modified. Skipped when the downloaded models are missing.
"""

import shutil
import time
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import create_app

REAL = get_settings()
MODELS_READY = (REAL.models_dir / "face_landmarker.task").exists() and (
    REAL.models_dir / "easyocr"
).exists()
pytestmark = pytest.mark.skipif(not MODELS_READY, reason="models not downloaded")

TIMEOUT_S = 180


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> Iterator[TestClient]:
    tmp: Path = tmp_path_factory.mktemp("argus")
    shutil.copytree(REAL.meta_dir, tmp / "meta")
    settings = Settings(data_dir=tmp / "data", meta_dir=tmp / "meta", frontend_dir=tmp / "none")
    # `with` runs the lifespan: DB init, model loading, runner start/stop.
    with TestClient(create_app(settings)) as c:
        yield c


def wait_until_done(client: TestClient, batch_id: int) -> dict:
    deadline = time.time() + TIMEOUT_S
    while time.time() < deadline:
        batch = client.get(f"/api/batches/{batch_id}").json()
        if batch["status"] in ("done", "failed"):
            return batch
        time.sleep(0.5)
    raise TimeoutError("batch did not finish")


@pytest.mark.parametrize("profile", ["portrait", "inspection"])
def test_full_review_loop(client: TestClient, profile: str) -> None:
    created = client.post(f"/api/batches/demo/{profile}")
    assert created.status_code == 201
    batch = wait_until_done(client, created.json()["id"])
    assert batch["status"] == "done"
    assert all(im["done"] and im["meta_score"] is not None for im in batch["images"])

    # The queue holds every flagged image plus ≥1 audit image.
    queue = client.get(f"/api/batches/{batch['id']}/queue").json()
    assert queue and any(im["in_audit"] for im in queue)

    detail = client.get(f"/api/images/{queue[0]['id']}").json()
    assert detail["features"] and detail["explanation"]
    assert client.get(f"/api/images/{queue[0]['id']}/file").status_code == 200

    # Review everything in the queue, then the human points show up in metrics.
    for im in queue:
        decision = "confirmed" if im["flagged"] else "ok"
        assert client.put(f"/api/images/{im['id']}/review", json={"decision": decision}).is_success
    metrics = client.get(f"/api/meta/{profile}/metrics").json()
    assert len(metrics["reviewed"]) == len(queue) and metrics["seed"]

    # Retrain → version 2 becomes active and counts the human labels.
    new = client.post(f"/api/meta/{profile}/retrain").json()
    assert new["version"] == 2 and new["is_active"] and new["n_human"] == len(queue)
    versions = client.get(f"/api/meta/{profile}/versions").json()
    assert [v["is_active"] for v in versions] == [True, False]


def test_sse_replays_finished_batch(client: TestClient) -> None:
    batch_id = client.post("/api/batches/demo/portrait").json()["id"]
    wait_until_done(client, batch_id)
    with client.stream("GET", f"/api/batches/{batch_id}/events") as response:
        body = "".join(response.iter_text())
    assert "event: batch_start" in body and "event: batch_done" in body


def test_rejects_non_images(client: TestClient) -> None:
    response = client.post(
        "/api/batches",
        data={"profile": "portrait"},
        files=[("files", ("notes.jpg", b"not really a jpeg", "image/jpeg"))],
    )
    assert response.status_code == 422


def test_threshold_validation(client: TestClient) -> None:
    assert client.put("/api/meta/portrait/threshold", json={"threshold": 1.5}).status_code == 422
    ok = client.put("/api/meta/portrait/threshold", json={"threshold": 0.4})
    assert ok.json()["threshold"] == 0.4


def test_cors_allows_only_configured_origins(tmp_path: Path) -> None:
    """A separately hosted frontend may call the API; other sites get no CORS grant."""
    allowed = "https://argus.example"
    settings = Settings(data_dir=tmp_path, frontend_dir=tmp_path / "none", cors_origins=allowed)
    # No `with`: the lifespan (model loading) is skipped; /health needs none.
    client = TestClient(create_app(settings))

    ok = client.get("/api/health", headers={"Origin": allowed})
    assert ok.headers.get("access-control-allow-origin") == allowed

    other = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in other.headers


def test_redirects_pages_to_hosted_frontend(tmp_path: Path) -> None:
    """With the frontend on Vercel, the API host sends page visits there."""
    site = "https://argus.example"
    settings = Settings(data_dir=tmp_path, frontend_dir=tmp_path / "none", frontend_url=site)
    client = TestClient(create_app(settings), follow_redirects=False)

    page = client.get("/app/metrics/portrait")
    assert page.status_code == 307
    assert page.headers["location"] == f"{site}/app/metrics/portrait"
    assert client.get("/api/nope").status_code == 404  # API typos stay errors
