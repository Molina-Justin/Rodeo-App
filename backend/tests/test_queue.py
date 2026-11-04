import json
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import queue
from app.db import Session
from app.main import app
from app.models import Attempt, AttemptStatus, Confidence, Difficulty, Outcome, Problem, Trip
from app.seed import seed_categories

client = TestClient(app)
NOW = datetime.now(UTC)
# slug, number, difficulty, Premium
PROBLEMS = [
    ("two-sum", 1, Difficulty.easy, False),
    ("number-of-islands", 200, Difficulty.medium, False),
    ("course-schedule", 207, Difficulty.medium, False),
    ("course-schedule-ii", 210, Difficulty.medium, False),
    ("meeting-rooms", 252, Difficulty.easy, True),
]


@pytest.fixture(autouse=True)
def problems():
    with Session() as session:
        seed_categories(session)
        for slug, number, difficulty, paid in PROBLEMS:
            session.add(
                Problem(
                    slug=slug,
                    leetcode_id=number,
                    title=slug.replace("-", " ").title(),
                    url=f"https://leetcode.com/problems/{slug}/",
                    difficulty=difficulty,
                    paid_only=paid,
                )
            )
        session.commit()


def log(slug, days_ago, outcome=Outcome.alone, minutes=10, tripped=()):
    with Session() as session:
        session.add(
            Attempt(
                problem=session.query(Problem).filter_by(slug=slug).one(),
                status=AttemptStatus.logged,
                started_at=NOW - timedelta(days=days_ago),
                duration_sec=minutes * 60,
                outcome=outcome,
                confidence=Confidence.yes,
                tripped=list(tripped),
                score=0,
            )
        )
        session.commit()


def ids(slugs):
    with Session() as session:
        by_slug = {p.slug: p.id for p in session.query(Problem)}
    return [by_slug[s] for s in slugs]


def put(slugs):
    return client.put("/api/queue", json={"problem_ids": ids(slugs)})


def slugs():
    return [p["slug"] for p in client.get("/api/queue").json()]


def plan(*items, version=1):
    return json.dumps({"rodeo_plan": version, "summary": "s", "items": list(items)})


def preview(text):
    return client.post("/api/queue/preview", json={"text": text})


def test_put_replaces_the_order_once_each():
    assert put(["course-schedule", "two-sum", "course-schedule"]).status_code == 200
    assert slugs() == ["course-schedule", "two-sum"]
    put(["two-sum"])
    assert slugs() == ["two-sum"]
    assert client.put("/api/queue", json={"problem_ids": [999]}).status_code == 404
    assert slugs() == ["two-sum"]


def test_logging_removes_from_the_queue_and_discarding_doesnt():
    put(["two-sum", "course-schedule"])
    attempt = client.post("/api/attempts", json={"problem_id": ids(["two-sum"])[0]}).json()
    client.delete(f"/api/attempts/{attempt['id']}")
    assert slugs() == ["two-sum", "course-schedule"]

    attempt = client.post("/api/attempts", json={"problem_id": ids(["two-sum"])[0]}).json()
    answers = {"duration_sec": 600, "outcome": "unfinished", "confidence": "not_yet", "tripped": []}
    client.post(f"/api/attempts/{attempt['id']}/log", json=answers)
    assert slugs() == ["course-schedule"]


def test_reply_is_found_in_fences_and_prose():
    text = (
        f"Here's your plan:\n```json\n{plan({'slug': 'two-sum', 'id': 1})}\n```\nGood luck {{you}}!"
    )
    reply, found = queue.parse_reply(text)
    assert ([i.slug for i in reply.items], found) == (["two-sum"], 1)


def test_reply_is_repaired_only_when_strict_json_fails():
    loose = """{“rodeo_plan”: 1, // version
      "items": [{"slug": "two-sum", "why": "see https://leetcode.com/problems/two-sum/",},],}"""
    reply, _ = queue.parse_reply("﻿" + loose)
    assert reply.items[0].why == "see https://leetcode.com/problems/two-sum/"
    # valid as it is, so the smart quotes inside the string stay
    strict, _ = queue.parse_reply(plan({"slug": "two-sum", "why": "the “classic”"}))
    assert strict.items[0].why == "the “classic”"


def test_the_last_valid_plan_wins_and_the_prompts_example_never_does():
    example = '{"rodeo_plan": 1, "items": [{"slug": "<slug>", "id": <number>}]}'
    text = f"{example}\n{plan({'slug': 'two-sum'})}\n{plan({'slug': 'course-schedule'})}"
    reply, found = queue.parse_reply(text)
    assert (reply.items[0].slug, found) == ("course-schedule", 2)
    with pytest.raises(ValueError):
        queue.parse_reply(example)


@pytest.mark.parametrize(
    "text",
    [
        plan({"slug": "two-sum"})[:-3],  # cut off
        plan({"slug": "two-sum"}, version=2),
        "Sure! Do two-sum first.",
        '{"items": [{"slug": "two-sum"}]}',
    ],
)
def test_nothing_applies_without_a_complete_plan(text):
    response = preview(text)
    assert response.status_code == 422
    assert response.json()["detail"] == queue.NOT_FOUND


def test_slugs_are_normalised():
    assert queue.normalise(" https://leetcode.com/problems/Two_Sum/description/ ") == "two-sum"
    assert queue.normalise("Course Schedule") == "course-schedule"


def test_doubtful_rows_start_unchecked_with_a_note():
    log("two-sum", 3)  # a clean first try: Known
    rows = preview(
        plan(
            {"slug": "two-sum", "id": 1},
            {"slug": "course-schedule", "id": 210},  # number disagrees
            {"slug": "number-of-island", "id": 200},  # mistyped, found by number
            {"slug": "course-schedule-iii"},  # mistyped, found by a close match
            {"slug": "meeting-rooms", "id": 252},
            {"slug": "alien-dictionary", "id": 269},  # not in the catalog
            {"slug": "two-sum"},  # repeat
        )
    ).json()
    got = [
        (r["given"], r["problem"] and r["problem"]["slug"], r["checked"], r["note"])
        for r in rows["rows"]
    ]
    assert got == [
        ("two-sum", "two-sum", True, None),
        ("course-schedule", "course-schedule", False, "The number says 210. Course Schedule Ii"),
        ("number-of-island", "number-of-islands", False, "Did you mean 200. Number Of Islands?"),
        (
            "course-schedule-iii",
            "course-schedule-ii",
            False,
            "Did you mean 210. Course Schedule Ii?",
        ),
        ("meeting-rooms", "meeting-rooms", False, "Premium"),
        ("alien-dictionary", None, False, "Not in your catalog"),
    ]
    assert [r["known"] for r in rows["rows"]] == [True, False, False, False, False, False]
    assert rows["warnings"] == ["Dropped 1 repeated problem."]


def test_over_30_is_truncated_and_why_is_cut():
    items = [{"slug": "two-sum", "why": "x" * 500}] + [{"slug": f"p-{i}"} for i in range(40)]
    body = preview(plan(*items)).json()
    assert len(body["rows"]) == queue.MAX_ITEMS
    assert len(body["rows"][0]["why"]) == queue.WHY_CHARS
    assert body["warnings"][0] == "The reply listed 41 problems; kept the first 30."


def test_prompt_has_every_section():
    log("two-sum", 3)
    log("course-schedule", 5, Outcome.solution, 40, [Trip.approach])
    put(["number-of-islands"])
    text = client.get("/api/queue/prompt").json()["markdown"]
    for line in [
        "Goal: <write your goal here",
        "## Current queue\n1. 200 number-of-islands · Medium",
        "## Due for review (most days late first)\n207 course-schedule · Medium · 2 days late",
        "207 course-schedule · M · used a solution · 40m/25m · could redo: yes"
        " · tripped: finding the approach",
        "## Known: solved cleanly, don't add\n1 two-sum",
        "Unstarted: ",
    ]:
        assert line in text
    assert "Graphs" in text.split("## Topics")[1].split("## Current queue")[0]


def test_prompt_drops_known_then_recent_attempts_then_their_detail(monkeypatch):
    log("two-sum", 30)  # Known
    for day in range(12):
        log("course-schedule", day, Outcome.hint, tripped=[Trip.edge_cases])
    with Session() as session:
        full = queue.prompt(session, NOW)
        recent = lambda text: text.count("207 course-schedule · M ·")  # noqa: E731
        assert "## Known" in full and recent(full) == 12

        monkeypatch.setattr(queue, "MAX_CHARS", len(full) - 1)
        no_known = queue.prompt(session, NOW)
        assert "## Known" not in no_known and recent(no_known) == 12

        monkeypatch.setattr(queue, "MAX_CHARS", len(no_known) - 1)
        assert recent(queue.prompt(session, NOW)) == 10

        monkeypatch.setattr(queue, "MAX_CHARS", 1)
        smallest = queue.prompt(session, NOW)
        assert recent(smallest) == 5 and "tripped:" not in smallest
