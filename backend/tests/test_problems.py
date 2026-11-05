import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import Session
from app.main import app
from app.models import Attempt, AttemptStatus, Outcome, Problem
from app.seed import seed_categories
from app.sync import upsert_problems

QUESTIONS = json.loads((Path(__file__).parent / "fixtures" / "leetcode_page.json").read_text())[
    "data"
]["problemsetQuestionList"]["questions"]
MERGE_INTERVALS = {
    "frontendQuestionId": "56",
    "title": "Merge Intervals",
    "titleSlug": "merge-intervals",
    "difficulty": "Medium",
    "acRate": 49.0,
    "paidOnly": False,
    "topicTags": [{"name": "Array", "slug": "array"}, {"name": "Sorting", "slug": "sorting"}],
}

client = TestClient(app)


@pytest.fixture(autouse=True)
def problems():
    with Session() as session:
        seed_categories(session)
        upsert_problems(session, [*QUESTIONS, MERGE_INTERVALS])
        two_sum = session.query(Problem).filter_by(slug="two-sum").one()
        for score, status in [(80, AttemptStatus.logged), (None, AttemptStatus.in_progress)]:
            session.add(
                Attempt(problem=two_sum, status=status, started_at=datetime.now(UTC), score=score)
            )
        session.commit()


def slugs(**params):
    return [p["slug"] for p in client.get("/api/problems", params=params).json()["items"]]


def test_list_orders_by_leetcode_id_and_counts_only_logged_attempts():
    page = client.get("/api/problems").json()
    assert page["total"] == 4
    assert [p["leetcode_id"] for p in page["items"]] == [1, 2, 56, 215]
    two_sum = page["items"][0]
    assert (two_sum["attempt_count"], two_sum["best_score"]) == (1, 80)
    assert [c["slug"] for c in two_sum["categories"]] == ["arrays-hashing"]


def test_best_outcome_is_the_best_logged_result():
    with Session() as session:
        two_sum = session.query(Problem).filter_by(slug="two-sum").one()
        for outcome, status in [
            (Outcome.solution, AttemptStatus.logged),
            (Outcome.hint, AttemptStatus.logged),
            (Outcome.alone, AttemptStatus.in_progress),
        ]:
            session.add(
                Attempt(
                    problem=two_sum, status=status, started_at=datetime.now(UTC), outcome=outcome
                )
            )
        session.commit()
    items = client.get("/api/problems").json()["items"]
    assert [p["best_outcome"] for p in items] == ["hint", None, None, None]


def test_override_category_replaces_tag_categories():
    assert slugs(category="intervals") == ["merge-intervals"]
    assert "merge-intervals" not in slugs(category="arrays-hashing")
    merge = client.get("/api/problems", params={"q": "56"}).json()["items"][0]
    assert [c["slug"] for c in merge["categories"]] == ["intervals"]


def test_filters():
    assert slugs(category="heap") == ["kth-largest-element-in-an-array"]
    assert slugs(difficulty="easy") == ["two-sum"]
    assert slugs(category=["heap", "intervals"]) == [
        "merge-intervals",
        "kth-largest-element-in-an-array",
    ]
    assert slugs(difficulty=["easy", "medium"], q="two") == ["two-sum", "add-two-numbers"]
    assert slugs(attempted=True) == ["two-sum"]
    assert "two-sum" not in slugs(attempted=False)
    assert slugs(q="two numbers") == ["add-two-numbers"]
    assert slugs(limit=1, offset=1) == ["add-two-numbers"]
    assert client.get("/api/problems", params={"category": "nope"}).status_code == 404


def test_get_and_create_custom_problem():
    assert client.get("/api/problems/9999").status_code == 404
    body = {"title": "Rodeo Warmup", "difficulty": "easy", "tag_slugs": ["stack"]}
    created = client.post("/api/problems", json=body)
    assert created.status_code == 201
    problem = created.json()
    assert (problem["slug"], problem["is_custom"]) == ("custom-rodeo-warmup", True)
    assert [c["slug"] for c in problem["categories"]] == ["stack"]
    assert client.get(f"/api/problems/{problem['id']}").json()["title"] == "Rodeo Warmup"
    assert client.post("/api/problems", json=body).status_code == 409
    bad_tag = {**body, "title": "Other", "tag_slugs": ["nope"]}
    assert client.post("/api/problems", json=bad_tag).status_code == 422


def test_sort():
    assert slugs(sort="title") == [
        "add-two-numbers",
        "kth-largest-element-in-an-array",
        "merge-intervals",
        "two-sum",
    ]
    assert slugs(sort="difficulty", order="desc") == [
        "add-two-numbers",
        "merge-intervals",
        "kth-largest-element-in-an-array",
        "two-sum",
    ]
    assert slugs(sort="acceptance", order="desc")[:2] == [
        "kth-largest-element-in-an-array",
        "two-sum",
    ]
    for order in ("asc", "desc"):
        assert slugs(sort="best_score", order=order)[0] == "two-sum"
    assert client.get("/api/problems", params={"sort": "nope"}).status_code == 422


def test_catalog_reports_size_and_last_sync():
    catalog = client.get("/api/problems/catalog").json()
    assert catalog["problems"] == 4
    assert catalog["synced_at"] is not None


def test_search_takes_percent_and_underscore_literally():
    assert slugs(q="%") == [] and slugs(q="_") == []


def test_custom_problems_with_non_latin_titles_get_their_own_slugs():
    first = client.post("/api/problems", json={"title": "二分", "difficulty": "easy"})
    second = client.post("/api/problems", json={"title": "回溯", "difficulty": "easy"})
    assert first.status_code == second.status_code == 201
    assert first.json()["slug"] == "custom-二分"
