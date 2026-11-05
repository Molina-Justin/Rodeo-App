import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import Session
from app.main import app
from app.models import (
    Attempt,
    AttemptStatus,
    Confidence,
    Outcome,
    Problem,
    Recording,
    RecordingStatus,
    TranscriptSegment,
    Trip,
)
from app.scoring import attempt_score
from app.seed import seed_categories
from app.sync import upsert_problems

QUESTIONS = json.loads((Path(__file__).parent / "fixtures" / "leetcode_page.json").read_text())[
    "data"
]["problemsetQuestionList"]["questions"]
# (slug, day in Sept/Oct 2026, outcome, duration_sec)
ATTEMPTS = [
    ("two-sum", (10, 1), Outcome.hint, 1120),
    ("two-sum", (10, 5), Outcome.unfinished, 600),
    ("add-two-numbers", (10, 3), Outcome.solution, 1500),
    ("kth-largest-element-in-an-array", (9, 20), Outcome.alone, 900),
]


def words(*triples):
    return [{"w": w, "s": s, "e": e, "p": 0.9} for w, s, e in triples]


@pytest.fixture(autouse=True)
def seeded():
    with Session() as session:
        seed_categories(session)
        upsert_problems(session, QUESTIONS)
        attempts = []
        for slug, (month, day), outcome, duration in ATTEMPTS:
            problem = session.query(Problem).filter_by(slug=slug).one()
            attempt = Attempt(
                problem=problem,
                status=AttemptStatus.logged,
                started_at=datetime(2026, month, day, 10, tzinfo=UTC),
                duration_sec=duration,
                outcome=outcome,
                confidence=Confidence.probably,
                score=attempt_score(problem.difficulty, outcome, duration),
            )
            session.add(attempt)
            attempts.append(attempt)
        first = attempts[0]
        first.code = 'fence = "```"\n'
        first.language = "python"
        first.tripped = [Trip.approach, Trip.edge_cases]
        first.notes_md = "- **Idea:** store complements"
        first.recordings = [
            Recording(
                path="a.webm",
                mime="audio/webm",
                status=RecordingStatus.done,
                segments=[
                    TranscriptSegment(
                        start=0.0,
                        end=4.2,
                        text=" Okay so um hash map.",
                        words_json=words(
                            (" Okay", 0.0, 0.5),
                            (" so", 0.6, 0.9),
                            (" um", 1.0, 1.3),
                            (" hash", 3.5, 3.9),
                            (" map.", 4.0, 4.2),
                        ),
                    ),
                    TranscriptSegment(
                        start=7.6,
                        end=9.0,
                        text=" Uh, done.",
                        words_json=words((" Uh,", 7.6, 7.9), (" done.", 8.0, 9.0)),
                    ),
                ],
            )
        ]
        # not transcribed yet, so left out
        attempts[1].recordings = [
            Recording(path="b.webm", mime="audio/webm", status=RecordingStatus.queued)
        ]
        session.add(
            Attempt(
                problem=attempts[2].problem,
                status=AttemptStatus.in_progress,
                started_at=datetime.now(UTC),
            )
        )
        session.commit()


client = TestClient(app)


def export(**params):
    response = client.get("/api/export", params=params)
    assert response.status_code == 200, response.text
    return response.json()["markdown"]


def outline(markdown):
    return [line for line in markdown.splitlines() if line.startswith(("#", "Scope:", "Dates:"))]


def test_attempt_scope_snapshot():
    assert (
        export(attempt=1)
        == """\
# Rodeo practice log
Scope: attempt 1 on 1. Two Sum
Dates: 2026-10-01 to 2026-10-01 · 1 attempt on 1 problem
Score is 0–100 from the outcome (solved on my own 100, solved with help 75, used a solution 45, \
didn't finish 20), minus up to 15 past the target time (easy 15m, medium 25m, hard 40m). \
Transcripts are think-aloud recordings, timed [mm:ss.s–mm:ss.s].
Review my problem-solving and my think-aloud communication: pace (wpm), filler words and long \
pauses, citing specific moments by timestamp.

## 1. Two Sum — Easy
Categories: Arrays & Hashing · Acceptance: 58.0%

### Attempt 1 — 2026-10-01, 18m 40s
Outcome: solved with help · Could solve it again without help: probably · Score: 71
Tripped up by: finding the approach, edge cases

````python
fence = "```"
````

Notes:

- **Idea:** store complements

Transcript (47 wpm, 2 fillers, 2 pauses > 2s):
[00:00.0–00:04.2] Okay so um (pause 2.2s) hash map.
(pause 3.4s)
[00:07.6–00:09.0] Uh, done.
"""
    )


def test_problem_scope_numbers_attempts_and_skips_pending_transcripts():
    markdown = export(problem=1)
    assert outline(markdown) == [
        "# Rodeo practice log",
        "Scope: all attempts on 1. Two Sum",
        "Dates: 2026-10-01 to 2026-10-05 · 2 attempts on 1 problem",
        "## 1. Two Sum — Easy",
        "### Attempt 1 — 2026-10-01, 18m 40s",
        "### Attempt 2 — 2026-10-05, 10m",
    ]
    assert markdown.count("Transcript (") == 1


def test_category_scope_groups_problems_by_first_attempt():
    assert outline(export(category=["linked-list", "heap"])) == [
        "# Rodeo practice log",
        "Scope: attempts in Linked List, Heap / Priority Queue",
        "Dates: 2026-09-20 to 2026-10-03 · 2 attempts on 2 problems",
        "## 215. Kth Largest Element in an Array — Medium",
        "### Attempt 1 — 2026-09-20, 15m",
        "## 2. Add Two Numbers — Medium",
        "### Attempt 1 — 2026-10-03, 25m",
    ]


def test_all_scope_leaves_out_attempts_in_progress():
    assert outline(export()) == [
        "# Rodeo practice log",
        "Scope: all attempts",
        "Dates: 2026-09-20 to 2026-10-05 · 4 attempts on 3 problems",
        "## 215. Kth Largest Element in an Array — Medium",
        "### Attempt 1 — 2026-09-20, 15m",
        "## 1. Two Sum — Easy",
        "### Attempt 1 — 2026-10-01, 18m 40s",
        "### Attempt 2 — 2026-10-05, 10m",
        "## 2. Add Two Numbers — Medium",
        "### Attempt 1 — 2026-10-03, 25m",
    ]


def test_date_range_keeps_attempt_numbers():
    assert outline(export(since="2026-10-02", until="2026-10-04")) == [
        "# Rodeo practice log",
        "Scope: all attempts",
        "Dates: 2026-10-02 to 2026-10-04 · 1 attempt on 1 problem",
        "## 2. Add Two Numbers — Medium",
        "### Attempt 1 — 2026-10-03, 25m",
    ]
    assert "### Attempt 2 — 2026-10-05" in export(since="2026-10-05")


def test_empty_export_still_has_a_header():
    assert outline(export(category=["tries"])) == [
        "# Rodeo practice log",
        "Scope: attempts in Tries",
        "Dates: — to — · 0 attempts on 0 problems",
    ]


@pytest.mark.parametrize(
    ("params", "status"),
    [
        ({"attempt": 1, "problem": 1}, 422),
        ({"category": ["nope"]}, 422),
        ({"attempt": 99}, 404),
        ({"attempt": 5}, 404),  # in progress
        ({"problem": 99}, 404),
    ],
)
def test_bad_scopes(params, status):
    assert client.get("/api/export", params=params).status_code == status
