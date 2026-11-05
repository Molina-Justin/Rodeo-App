from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import Session
from app.main import app
from app.models import Difficulty, Problem

client = TestClient(app)
ANSWERS = {"duration_sec": 18 * 60, "outcome": "hint", "confidence": "probably", "tripped": []}


@pytest.fixture(autouse=True)
def problems():
    with Session() as session:
        for slug, difficulty in [("two-sum", Difficulty.easy), ("lru-cache", Difficulty.medium)]:
            session.add(Problem(slug=slug, title=slug, url="", difficulty=difficulty))
        session.commit()


def start(problem_id=1):
    return client.post("/api/attempts", json={"problem_id": problem_id})


def test_start_is_current_until_logged():
    assert client.get("/api/attempts/current").json() is None
    attempt = start().json()
    assert attempt["status"] == "in_progress"
    assert attempt["started_at"].endswith("Z")
    assert client.get("/api/attempts/current").json()["id"] == attempt["id"]

    body = {**ANSWERS, "tripped": ["edge_cases", "bugs", "edge_cases"]}
    logged = client.post(f"/api/attempts/{attempt['id']}/log", json=body).json()
    assert (logged["status"], logged["score"]) == ("logged", 72)  # 75 - 3 for 3 min over easy
    assert logged["tripped"] == ["edge_cases", "bugs"]
    assert logged["ended_at"] is not None
    assert client.get("/api/attempts/current").json() is None


def test_one_attempt_in_progress_at_a_time():
    start(1)
    response = start(2)
    assert response.status_code == 409
    assert "two-sum" in response.json()["detail"]


def test_log_validates_and_only_once():
    attempt_id = start().json()["id"]
    for wrong in ({"outcome": "maybe"}, {"tripped": ["typos"]}, {"tripped": None}):
        response = client.post(f"/api/attempts/{attempt_id}/log", json={**ANSWERS, **wrong})
        assert response.status_code == 422
    assert client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS).status_code == 200
    assert client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS).status_code == 409


def test_log_accepts_edited_date_in_any_timezone():
    attempt_id = start().json()["id"]
    body = {**ANSWERS, "started_at": "2026-10-01T09:00:00-04:00"}
    logged = client.post(f"/api/attempts/{attempt_id}/log", json=body).json()
    assert logged["started_at"] == "2026-10-01T13:00:00Z"
    assert logged["ended_at"] == "2026-10-01T13:18:00Z"


def test_start_times_in_the_future_are_rejected():
    attempt_id = start().json()["id"]
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    response = client.post(
        f"/api/attempts/{attempt_id}/log", json={**ANSWERS, "started_at": tomorrow}
    )
    assert response.status_code == 422 and "in the future" in response.text
    # a couple of minutes ahead is clock skew, not a mistake
    soon = (datetime.now(UTC) + timedelta(minutes=2)).isoformat()
    assert (
        client.post(
            f"/api/attempts/{attempt_id}/log", json={**ANSWERS, "started_at": soon}
        ).status_code
        == 200
    )
    assert (
        client.patch(f"/api/attempts/{attempt_id}", json={"started_at": tomorrow}).status_code
        == 422
    )


def test_patch_recomputes_score_and_rejects_empty_answers():
    attempt_id = start().json()["id"]
    client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS)

    updated = client.patch(
        f"/api/attempts/{attempt_id}", json={"outcome": "alone", "notes_md": "**ok**"}
    )
    assert (updated.json()["score"], updated.json()["notes_md"]) == (97, "**ok**")
    assert client.patch(f"/api/attempts/{attempt_id}", json={"outcome": None}).status_code == 422


def test_patch_requires_a_logged_attempt():
    attempt_id = start().json()["id"]
    assert client.patch(f"/api/attempts/{attempt_id}", json={"outcome": "alone"}).status_code == 409


def test_list_is_logged_only_newest_first_and_delete_removes():
    first = start().json()["id"]
    client.post(
        f"/api/attempts/{first}/log", json={**ANSWERS, "started_at": "2026-10-01T09:00:00Z"}
    )
    second = start().json()["id"]
    client.post(
        f"/api/attempts/{second}/log", json={**ANSWERS, "started_at": "2026-10-05T09:00:00Z"}
    )
    start()  # in progress: not listed

    assert [a["id"] for a in client.get("/api/problems/1/attempts").json()] == [second, first]
    assert client.delete(f"/api/attempts/{first}").status_code == 204
    assert [a["id"] for a in client.get("/api/problems/1/attempts").json()] == [second]
    assert client.delete(f"/api/attempts/{first}").status_code == 404


def test_missing_problem_is_404():
    assert start(999).status_code == 404
    assert client.get("/api/problems/999/attempts").status_code == 404


def test_problem_list_shows_utc_last_attempt():
    attempt_id = start().json()["id"]
    client.post(
        f"/api/attempts/{attempt_id}/log",
        json={**ANSWERS, "started_at": datetime(2026, 10, 1, 9, tzinfo=UTC).isoformat()},
    )
    problem = client.get("/api/problems/1").json()
    assert (problem["attempt_count"], problem["best_score"]) == (1, 72)
    assert problem["last_attempt_at"] == "2026-10-01T09:00:00Z"
