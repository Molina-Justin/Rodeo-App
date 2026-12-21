import gzip
import json
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import config, demo_store
from app import demo as demo_module
from app.db import Session, get_session
from app.demo import CATALOG, RATE, _encode, recording_for
from app.demo_content import CONTENT
from app.main import DEMO_MAX_BODY, app
from app.models import Attempt, Problem
from app.sync import upsert_problems


@pytest.fixture(scope="session")
def clips(tmp_path_factory):
    """Silent clips saved the way `python -m app.demo record` saves voiced ones; encoding them
    once keeps each demo startup quick."""
    folder = tmp_path_factory.mktemp("demo_audio")
    for slug, content in CONTENT.items():
        if "transcript" in content:
            segments, samples = recording_for(content["transcript"], speak=lambda _: None)
            _encode(folder / f"{slug}.webm", samples)
            fields = ("start", "end", "text", "words_json")
            saved = {
                "duration_sec": round(len(samples) / RATE, 1),
                "segments": [{f: getattr(s, f) for f in fields} for s in segments],
            }
            (folder / f"{slug}.json").write_text(json.dumps(saved))
    return folder


@pytest.fixture
def demo(monkeypatch, clips):
    monkeypatch.setattr(demo_module, "CLIPS", clips)
    monkeypatch.setattr(config, "DEMO", True)
    monkeypatch.setattr(config, "DEMO_REPO_URL", "https://github.com/someone/rodeo")
    (config.DATA_DIR / "demo-built").unlink(missing_ok=True)
    with TestClient(app) as client:  # runs the demo startup, which also drops earlier copies
        yield client
    (config.DATA_DIR / "demo-built").unlink(missing_ok=True)


def _two_sum_attempts(client) -> list[dict]:
    problem = client.get("/api/problems", params={"q": "Two Sum"}).json()["items"][0]
    return client.get(f"/api/problems/{problem['id']}/attempts").json()


def _attempt_id(client) -> int:
    return _two_sum_attempts(client)[0]["id"]


def test_catalog_snapshot_loads_with_every_classic():
    with gzip.open(CATALOG, "rt") as file:
        questions = json.load(file)
    with Session() as session:
        assert upsert_problems(session, questions) == len(questions)
        slugs = set(session.scalars(select(Problem.slug)))
    assert set(CONTENT) <= slugs


def test_demo_starts_with_attempts_up_next_and_classics(demo):
    assert demo.get("/api/health").json() == {"status": "ok"}
    assert demo.get("/api/stats").json()["attempts"] > 100
    assert len(demo.get("/api/queue").json()) == 5
    attempts = _two_sum_attempts(demo)
    assert attempts[0]["code"] and attempts[0]["recordings"][0]["transcript"]
    audio = demo.get(f"/api/recordings/{attempts[0]['recordings'][0]['id']}/audio")
    assert audio.status_code == 200


def test_config_reports_the_demo(demo):
    assert demo.get("/api/config").json() == {
        "demo": True,
        "repo_url": "https://github.com/someone/rodeo",
    }


def test_config_without_the_demo():
    assert TestClient(app).get("/api/config").json() == {"demo": False, "repo_url": ""}


def test_visitors_never_see_each_others_changes(demo):
    other = TestClient(app)
    attempt_id = _attempt_id(demo)
    assert demo.patch(f"/api/attempts/{attempt_id}", json={"notes_md": "mine"}).status_code == 200
    assert demo_store.COOKIE in demo.cookies

    def notes(client):
        return next(a["notes_md"] for a in _two_sum_attempts(client) if a["id"] == attempt_id)

    assert notes(demo) == "mine"
    assert notes(other) != "mine"
    assert other.patch(f"/api/attempts/{attempt_id}", json={"notes_md": "theirs"}).is_success
    assert (notes(demo), notes(other)) == ("mine", "theirs")


def test_each_visitor_can_have_an_attempt_running(demo):
    other = TestClient(app)
    problem_id = demo.get("/api/queue").json()[0]["id"]
    assert demo.post("/api/attempts", json={"problem_id": problem_id}).status_code == 201
    assert other.post("/api/attempts", json={"problem_id": problem_id}).status_code == 201


def test_reading_makes_no_copy(demo):
    demo.get("/api/stats")
    demo.get("/api/problems")
    assert demo_store.COOKIE not in demo.cookies
    assert not list(demo_store.VISITORS.glob("*.db"))


def test_idle_copies_are_deleted_and_come_back_fresh(demo, monkeypatch):
    attempt_id = _attempt_id(demo)
    demo.patch(f"/api/attempts/{attempt_id}", json={"notes_md": "mine"})
    assert len(list(demo_store.VISITORS.glob("*.db"))) == 1
    monkeypatch.setattr(demo_store, "IDLE_SEC", -1)
    demo_store.sweep()
    assert not list(demo_store.VISITORS.glob("*.db"))
    monkeypatch.setattr(demo_store, "IDLE_SEC", 3600)
    demo.patch(f"/api/attempts/{attempt_id}", json={"duration_sec": 600})  # same cookie
    found = _two_sum_attempts(demo)
    assert next(a for a in found if a["id"] == attempt_id)["notes_md"] != "mine"


def test_when_full_the_idlest_copy_is_taken_over_or_the_change_refused(demo, monkeypatch):
    monkeypatch.setattr(demo_store, "MAX_COPIES", 2)
    attempt_id = _attempt_id(demo)
    clients = [TestClient(app) for _ in range(3)]
    for client in clients[:2]:
        assert client.patch(f"/api/attempts/{attempt_id}", json={"notes_md": "x"}).is_success
    busy = clients[2].patch(f"/api/attempts/{attempt_id}", json={"notes_md": "x"})
    assert busy.status_code == 503
    monkeypatch.setattr(demo_store, "TAKEOVER_SEC", -1)
    assert clients[2].patch(f"/api/attempts/{attempt_id}", json={"notes_md": "x"}).is_success
    assert len(list(demo_store.VISITORS.glob("*.db"))) == 2


@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/api/backups/reset"),
        ("POST", "/api/backups/20261202T001717.488Z-daily.zip/restore"),
        ("DELETE", "/api/backups/20261202T001717.488Z-daily.zip"),
        ("POST", "/api/problems/sync"),
        ("POST", "/api/attempts/1/audio?session_id=abcdefgh&seq=0&mime=audio/webm"),
        ("POST", "/api/recordings/1/retry"),
    ],
)
def test_off_in_the_demo(demo, method, path):
    response = demo.request(method, path)
    assert response.status_code == 403
    assert "turned off in the demo" in response.json()["detail"]


@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/api/backups/nope.zip/restore"),
        ("DELETE", "/api/backups/nope.zip"),
        ("POST", "/api/recordings/999/retry"),
    ],
)
def test_the_same_requests_work_as_before_without_the_demo(method, path):
    assert TestClient(app).request(method, path).status_code == 404


def test_big_bodies_and_full_copies_are_refused(demo, monkeypatch):
    attempt_id = _attempt_id(demo)
    big = {"code": "x" * (DEMO_MAX_BODY + 1)}
    assert demo.patch(f"/api/attempts/{attempt_id}", json=big).status_code == 413
    assert demo.patch(f"/api/attempts/{attempt_id}", json={"code": "x"}).is_success
    monkeypatch.setattr(demo_store, "MAX_GROWTH", -1)
    full = demo.patch(f"/api/attempts/{attempt_id}", json={"code": "y"})
    assert full.status_code == 403


def test_custom_problems_are_capped_in_the_demo(demo, monkeypatch):
    from app.routers import problems

    monkeypatch.setattr(problems, "DEMO_MAX_CUSTOM", 2)
    add = lambda title: demo.post("/api/problems", json={"title": title, "difficulty": "easy"})  # noqa: E731
    assert add("one").status_code == 201
    assert add("two").status_code == 201
    assert add("three").status_code == 403


def test_deleting_an_attempt_keeps_the_shared_clip(demo):
    latest = _two_sum_attempts(demo)[0]
    recording_id = latest["recordings"][0]["id"]
    assert demo.delete(f"/api/attempts/{latest['id']}").status_code == 204
    assert TestClient(app).get(f"/api/recordings/{recording_id}/audio").status_code == 200


def test_demo_refuses_a_data_folder_with_real_attempts(monkeypatch):
    with Session() as session:
        upsert_problems(session, json.load(gzip.open(CATALOG, "rt"))[:1])
        problem_id = session.scalar(select(Problem.id))
        session.add(Attempt(problem_id=problem_id, status="in_progress", started_at=datetime.now()))
        session.commit()
    monkeypatch.setattr(config, "DEMO", True)
    with pytest.raises(SystemExit):
        demo_store.start()


def test_without_the_demo_sessions_use_the_one_database():
    session = next(get_session())
    assert session.get_bind().url.database.endswith("rodeo.db")
