import http.client
import json
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app import sync
from app.db import Session
from app.main import app
from app.models import Difficulty, Problem, Tag

PAGE = json.loads((Path(__file__).parent / "fixtures" / "leetcode_page.json").read_text())["data"][
    "problemsetQuestionList"
]


def test_upsert_problems_is_idempotent_and_updates_tag_names():
    with Session() as session:
        session.add(Tag(slug="heap-priority-queue", name="Heap Priority Queue"))
        session.commit()

        sync.upsert_problems(session, PAGE["questions"])
        sync.upsert_problems(session, PAGE["questions"])

        assert session.scalar(select(func.count()).select_from(Problem)) == 3
        kth = session.scalar(
            select(Problem).where(Problem.slug == "kth-largest-element-in-an-array")
        )
        assert kth.leetcode_id == 215
        assert kth.difficulty is Difficulty.medium
        assert kth.url == "https://leetcode.com/problems/kth-largest-element-in-an-array/"
        assert "Heap (Priority Queue)" in {t.name for t in kth.tags}


def test_fetch_all_pages_until_total(monkeypatch):
    questions = PAGE["questions"]
    monkeypatch.setattr(
        sync,
        "fetch_page",
        lambda skip, limit: {"total": 3, "questions": questions[skip : skip + limit]},
    )
    assert sync.fetch_all(page_size=2) == questions


def test_fetch_page_retries_dropped_connections(monkeypatch):
    calls = []

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return json.dumps({"data": {"problemsetQuestionList": PAGE}}).encode()

    def urlopen(request, timeout):
        calls.append(request)
        if len(calls) < 3:
            raise http.client.RemoteDisconnected("closed")
        return Response()

    monkeypatch.setattr(sync.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(sync.time, "sleep", lambda _: None)
    assert sync.fetch_page(0, 3) == PAGE
    assert len(calls) == 3


def test_sync_endpoint_reports_leetcode_outage(monkeypatch):
    def unavailable(*_):
        raise sync.LeetCodeUnavailable("LeetCode didn't respond.")

    monkeypatch.setattr("app.routers.problems.sync_problems", unavailable)
    response = TestClient(app).post("/api/problems/sync")
    assert response.status_code == 502
    assert response.json()["detail"] == "LeetCode didn't respond."


def test_fetch_page_gives_up_on_a_stalled_request_and_retries(monkeypatch):
    calls = []

    def urlopen(request, timeout):
        calls.append(request)
        if len(calls) == 1:
            time.sleep(0.5)  # stalled connection
        raise http.client.RemoteDisconnected("closed")

    monkeypatch.setattr(sync, "REQUEST_DEADLINE", 0.05)
    monkeypatch.setattr(sync.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(sync.time, "sleep", lambda _: None)
    started = time.monotonic()
    with pytest.raises(sync.LeetCodeUnavailable):
        sync.fetch_page(0, 100)
    assert time.monotonic() - started < 0.4
    assert len(calls) == 3


def test_upsert_strips_stray_spaces_from_titles():
    with Session() as session:
        sync.upsert_problems(session, [{**PAGE["questions"][0], "title": "  Two Sum "}])
        assert session.scalar(select(Problem.title)) == "Two Sum"


def test_upsert_follows_a_renamed_slug():
    question = PAGE["questions"][0]
    with Session() as session:
        sync.upsert_problems(session, [question])
        sync.upsert_problems(session, [{**question, "titleSlug": "two-sum-renamed"}])
        assert session.scalars(select(Problem.slug)).all() == ["two-sum-renamed"]
