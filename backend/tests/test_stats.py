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


def test_weeks_stop_at_the_longest_chart():
    weeks = stats(NOW + timedelta(weeks=60)).weeks
    assert len(weeks) == 26


def test_streak_counts_back_from_today_or_yesterday():
    assert stats().streak == 3
    assert stats(NOW + timedelta(days=1)).streak == 3
    assert stats(NOW + timedelta(days=2)).streak == 0


def test_each_problem_scores_under_its_most_specific_category():
    # kth-largest is tagged array and heap: Heap has fewer problems, so it counts there only;
    # add-two-numbers ties Linked List and Math & Geometry, so the earlier topic wins
    assert stats().topic_of == {1: "arrays-hashing", 2: "linked-list", 3: "heap"}
    arrays = category("arrays-hashing")
    assert arrays.parents == []
    # browsing still counts every tag
    assert {d: (c.solved, c.total) for d, c in arrays.counts.items()} == {
        "easy": (1, 1),
        "medium": (1, 1),
        "hard": (0, 0),
    }


def test_category_score_is_quality_times_coverage():
    # two-sum, solved on your own today with no confidence answer: 1.0 x 0.95
    # this tiny catalog's topic has 3 free points, so the target is 2 and an easy fills half
    arrays = category("arrays-hashing")
    assert (arrays.quality, arrays.points, arrays.target) == (95, 1, 2)
    assert (arrays.score, arrays.rating, arrays.first_tries) == (48, "practicing", 0)


def test_unsolved_problems_add_quality_evidence_but_no_coverage():
    # add-two-numbers, unfinished twice: credit 0.1 x 0.95, the next-day redo weighing a quarter
    linked = category("linked-list")
    assert linked.parents == ["two-pointers"]
    assert (linked.quality, linked.points, linked.score, linked.rating) == (9, 0, 0, "learning")
    assert linked.trend[-3:] == [None, None, 0]


def test_trend_holds_for_a_month_then_fades_without_practice():
    # kth-largest, solved with help 30 days ago: 0.6 x 0.95, not fading until it's a month old
    assert category("heap").trend[-6:] == [None, 57, 57, 57, 57, 57]
    assert category("heap", NOW + timedelta(days=60)).score == 49


def test_an_attempt_just_ahead_of_the_clock_counts_now():
    with Session() as session:
        problem = session.query(Problem).filter_by(slug="add-two-numbers").one()
        session.add(
            Attempt(
                problem=problem,
                status=AttemptStatus.logged,
                started_at=NOW + timedelta(minutes=2),
                duration_sec=600,
                outcome=Outcome.alone,
                confidence=Confidence.yes,
                tripped=[],
                score=attempt_score(problem.difficulty, Outcome.alone, 600),
            )
        )
        session.commit()
    linked = category("linked-list")
    assert linked.points == 2 and linked.score == linked.trend[-1] > 0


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


def test_solved_days_count_problems_solved_per_day():
    assert stats().solved_days == {date(2026, 9, 14): 1, date(2026, 10, 14): 1}


def test_readiness_averages_every_topic_with_unstarted_ones_as_zero():
    s = stats()
    assert s.readiness[-1] == round((48 + 0 + 57) / 18)
    assert s.readiness[-6] is None  # before the first attempt
    assert s.ready_needs.model_dump() == {"quality": 85, "first_tries": 2}


def test_solve_time_is_the_recent_median_against_the_target():
    s = stats()
    assert s.solve_sec == {"easy": 600, "medium": 1200, "hard": None}
    assert s.target_min == {"easy": 15, "medium": 25, "hard": 40}


def test_review_lists_problems_due_and_leaves_out_the_running_one():
    review = stats().review
    # two-sum was clean on the first try; add-two-numbers has an attempt running
    assert [(i.title, i.days_late, i.outcome) for i in review.items] == [
        ("Kth Largest Element in an Array", 27, "hint")
    ]
    assert (review.due, review.reviewed_today, review.next_due) == (1, 0, None)


def test_stats_endpoint():
    assert TestClient(app).get("/api/stats").json()["attempts"] == 4


def test_problems_filter_by_due():
    titles = [p["title"] for p in TestClient(app).get("/api/problems?due=true").json()["items"]]
    assert "Kth Largest Element in an Array" in titles
    assert "Two Sum" not in titles  # clean on the first try
