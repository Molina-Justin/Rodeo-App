from fastapi.testclient import TestClient

from app.main import app


def test_health():
    assert TestClient(app).get("/api/health").json() == {"status": "ok"}


def test_frontend_serves_files_and_falls_back_to_index(tmp_path, monkeypatch):
    from app import config

    (tmp_path / "index.html").write_text("app")
    (tmp_path / "logo.svg").write_text("logo")
    (tmp_path.parent / "secret.txt").write_text("secret")
    monkeypatch.setattr(config, "STATIC_DIR", tmp_path)
    client = TestClient(app)
    assert client.get("/logo.svg").text == "logo"
    assert client.get("/categories/heap").text == "app"
    assert client.get("/").headers["cache-control"] == "no-cache"
    assert "cache-control" not in client.get("/logo.svg").headers
    assert client.get("/..%2Fsecret.txt").text == "app"
    assert client.get("/api/nope").status_code == 404
    assert client.get("/api/health").json() == {"status": "ok"}


def test_frontend_is_absent_without_a_build(tmp_path, monkeypatch):
    from app import config

    monkeypatch.setattr(config, "STATIC_DIR", tmp_path / "dist")
    assert TestClient(app).get("/").status_code == 404


def test_cross_site_writes_are_refused():
    client = TestClient(app)
    cross_site = {"Sec-Fetch-Site": "cross-site"}
    assert client.post("/api/backups/reset", headers=cross_site).status_code == 403
    assert client.get("/api/health", headers=cross_site).status_code == 200
    assert client.post("/api/backups", headers={"Sec-Fetch-Site": "same-origin"}).status_code != 403
