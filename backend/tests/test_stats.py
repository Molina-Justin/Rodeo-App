import json
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import Session
from app.main import app
from app.models import Attempt, AttemptStatus, Confidence, Outcome, Problem, Trip
from app.scoring import attempt_score
from app.seed import seed_categories
from app.stats import build_stats
from app.sync import upsert_problems

QUESTIONS = json.loads((Path(__file__).parent / "fixtures" / "leetcode_page.json").read_text())[
    "data"
]["problemsetQuestionList"]["questions"]
NOW = datetime(2026, 10, 14, 12, tzinfo=UTC)  # a Wednesday
# (slug, started_at, outcome, tripped, duration_sec)
ATTEMPTS = [
    ("two-sum", NOW, Outcome.alone, [], 600),  # 100
    ("kth-largest-element-in-an-array", NOW - timedelta(days=30), Outcome.hint, [], 1200),
    (
        "add-two-numbers",
        datetime(2026, 10, 12, 9, tzinfo=UTC),
        Outcome.unfinished,
        [Trip.bugs],
        1200,
    ),
    (
        "add-two-numbers",
        datetime(2026, 10, 13, 9, tzinfo=UTC),
        Outcome.unfinished,
        [Trip.bugs, Trip.approach],
        600,
    ),
]


@pytest.fixture(autouse=True)
def seeded():
    with Session() as session:
        seed_categories(session)
        upsert_problems(session, QUESTIONS)
        for slug, started_at, outcome, tripped, duration in ATTEMPTS:
            problem = session.query(Problem).filter_by(slug=slug).one()
            session.add(
                Attempt(
                    problem=problem,
                    status=AttemptStatus.logged,
                    started_at=started_at,
                    duration_sec=duration,
                    outcome=outcome,
                    tripped=tripped,
                    score=attempt_score(problem.difficulty, outcome, duration),
                )
            )
        session.add(Attempt(problem=problem, status=AttemptStatus.in_progress, started_at=NOW))
        session.commit()


def stats(now=NOW):
    with Session() as session:
        return build_stats(session, now)


def category(slug, now=NOW):
    return next(c for c in stats(now).categories if c.slug == slug)


def test_totals_count_problems_solved_and_logged_attempts():
    s = stats()
    assert {d: (c.solved, c.total) for d, c in s.counts.items()} == {
        "easy": (1, 1),
        "medium": (1, 2),
        "hard": (0, 0),
    }
    assert s.attempts == 4


def test_weeks_run_monday_to_now_and_cover_at_least_twelve():
    weeks = stats().weeks
    assert len(weeks) == 12
    assert weeks[-1].start == date(2026, 10, 12)
    assert [w.attempts for w in weeks[-5:]] == [1, 0, 0, 0, 3]
    assert weeks[-1].solve_sec == {"easy": 600, "medium": None, "hard": None}
    assert weeks[-5].solve_sec["medium"] == 1200


def test_weeks_reach_back_to_the_first_attempt():
    weeks = stats(NOW + timedelta(weeks=20)).weeks
    assert weeks[0].start == date(2026, 9, 14)
    assert len(weeks) == 25


def test_streak_counts_back_from_today_or_yesterday():
    assert stats().streak == 3
    assert stats(NOW + timedelta(days=1)).streak == 3
    assert stats(NOW + timedelta(days=2)).streak == 0


def test_category_score_weights_difficulty_and_recency():
    # two-sum 100 at weight 1, kth-largest 80 at weight 2 halved by 30 days
    arrays = category("arrays-hashing")
    assert arrays.parents == []
    assert arrays.score == 88  # (100 + 75) / 2: the medium's double weight halved by 30 days
    assert arrays.rating == "interview_ready"
    assert {d: (c.solved, c.total) for d, c in arrays.counts.items()} == {
        "easy": (1, 1),
        "medium": (1, 1),
        "hard": (0, 0),
    }


def test_category_score_uses_each_problems_latest_attempt():
    linked = category("linked-list")
    assert linked.parents == ["two-pointers"]
    assert (linked.score, linked.rating) == (20, "learning")
    assert linked.trend[-3:] == [None, None, 20]


def test_trend_scores_each_week_end():
    assert category("arrays-hashing").trend[-6:] == [None, 75, 75, 75, 75, 88]


def test_category_without_attempts_is_unstarted():
    intervals = category("intervals")
    assert (intervals.score, intervals.rating) == (None, "unstarted")
    assert set(intervals.trend) == {None}


def test_tripped_counts_tags_from_the_last_30_days():
    assert stats().tripped == {"bugs": 2, "approach": 1}
    assert stats(NOW + timedelta(days=40)).tripped == {}


def test_newly_solved_counts_first_solves_in_the_last_30_days():
    assert stats().newly_solved == 2
    assert stats(NOW + timedelta(days=1)).newly_solved == 1


def test_days_count_attempts_per_day_for_a_year():
    assert stats().days == {
        date(2026, 9, 14): 1,
        date(2026, 10, 12): 1,
        date(2026, 10, 13): 1,
        date(2026, 10, 14): 1,
    }
    assert date(2026, 9, 14) in stats(NOW + timedelta(days=330)).days
    assert date(2026, 9, 14) not in stats(NOW + timedelta(days=340)).days


def test_readiness_averages_started_topics_each_week():
    s = stats()
    started = [c.score for c in s.categories if c.score is not None]
    assert s.readiness[-1] == round(sum(started) / len(started))
    assert s.readiness[0] is None


def test_solve_time_is_the_recent_median_against_the_target():
    s = stats()
    assert s.solve_sec == {"easy": 600, "medium": 1200, "hard": None}
    assert s.target_min == {"easy": 15, "medium": 25, "hard": 40}


def test_redo_lists_problems_last_marked_not_yet_oldest_first():
    with Session() as session:
        for a in session.query(Attempt).filter_by(status=AttemptStatus.logged):
            a.confidence = Confidence.not_yet
        # a later attempt that went fine takes add-two-numbers off the list
        session.query(Attempt).filter_by(
            started_at=datetime(2026, 10, 13, 9)
        ).one().confidence = Confidence.yes
        session.commit()
    redo = stats().redo
    assert [r.title for r in redo] == ["Kth Largest Element in an Array", "Two Sum"]
    assert redo[0].outcome == "hint"


def test_stats_endpoint():
    assert TestClient(app).get("/api/stats").json()["attempts"] == 4
