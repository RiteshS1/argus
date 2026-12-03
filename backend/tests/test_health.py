"""Smoke test: the app boots and the health route answers."""

from fastapi.testclient import TestClient

from app.main import create_app


def test_health_returns_ok() -> None:
    # TestClient runs the app in-process: no real server or network needed.
    client = TestClient(create_app())

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
