import random
from datetime import UTC, datetime, timedelta

import pytest

from app.models import Attempt, Confidence, Difficulty, Outcome, Problem
from app.scoring import (
    FIRST_TRIES_NEEDED,
    QUALITY_WEIGHT,
    READY,
    TARGET_MINUTES,
    _evidence,
    _first_try_in_time,
    _time_factor,
    attempt_score,
    novelty,
    rating,
    topic_score,
    topic_target,
)

FAST = 60  # well under every target


@pytest.mark.parametrize(
    ("outcome", "expected"),
    [
        (Outcome.alone, 100),
        (Outcome.hint, 75),
        (Outcome.solution, 45),
        (Outcome.unfinished, 20),
    ],
)
def test_every_outcome(outcome, expected):
    assert attempt_score(Difficulty.medium, outcome, FAST) == expected


@pytest.mark.parametrize(
    ("difficulty", "minutes", "expected"),
    [
        (Difficulty.easy, 15, 100),  # exactly on target: no penalty
        (Difficulty.easy, 22.5, 92),  # 1.5x target: -7.5, rounds to 92
        (Difficulty.medium, 50, 85),  # 2x target: full -15
        (Difficulty.hard, 200, 85),  # far past 2x: still -15
        (Difficulty.hard, 41, 100),  # 1 minute over 40: -0.375 rounds away
    ],
)
def test_time_penalty_edges(difficulty, minutes, expected):
    assert attempt_score(difficulty, Outcome.alone, int(minutes * 60)) == expected


def test_slowest_unfinished_attempt_keeps_a_little():
    assert attempt_score(Difficulty.easy, Outcome.unfinished, 60 * 60) == 5


@pytest.mark.parametrize(
    ("score", "expected"),
    [
        (None, "unstarted"),
        (0, "learning"),
        (39, "learning"),
        (40, "practicing"),
        (64, "practicing"),
        (65, "solid"),
        (84, "solid"),
        (85, "interview_ready"),
        (100, "interview_ready"),
    ],
)
def test_rating_thresholds(score, expected):
    assert rating(score) == expected


NOW = datetime(2026, 10, 14, 12, tzinfo=UTC)
E, M, H = Difficulty.easy, Difficulty.medium, Difficulty.hard


def attempt(problem, days_ago, outcome=Outcome.alone, confidence=Confidence.yes, minutes=None):
    """A logged attempt, in time unless `minutes` says otherwise."""
    minutes = TARGET_MINUTES[problem.difficulty] * 0.8 if minutes is None else minutes
    duration = None if minutes == "unknown" else int(minutes * 60)
    return Attempt(
        problem=problem,
        started_at=NOW - timedelta(days=days_ago),
        outcome=outcome,
        confidence=confidence,
        duration_sec=duration,
        score=attempt_score(problem.difficulty, outcome, duration or 60),
    )


def problems(n, history, difficulty=M):
    """n different problems, each attempted as `history(problem, i)` says."""
    return [history(Problem(difficulty=difficulty), i) for i in range(n)]


def solved(n, days_ago=lambda i: 3, difficulty=M, **kw):
    return problems(n, lambda p, i: [attempt(p, days_ago(i), **kw)], difficulty)


def topic(histories, target=12):
    return topic_score(histories, NOW, target)


def score(histories):
    return topic(histories).score


GRINDER = [Outcome.alone] * 7 + [Outcome.hint] * 3 + [Outcome.unfinished] * 2

# Who should rank where: an interview gives you a problem you haven't seen, so first tries
# on your own, in time, are the proof, and redoing problems you've seen the answer to is not.
LEARNERS = {
    "cold solver: 6 new mediums, each solved on your own the first time": (
        solved(6, lambda i: 21 - 3 * i),
        100,
        "interview_ready",
    ),
    "memorizer: saw 6 solutions, then redid them on your own twice": (
        problems(
            6,
            lambda p, i: [
                attempt(p, 30 - i, Outcome.solution, Confidence.not_yet),
                attempt(p, 20 - i),
                attempt(p, 10 - i),
            ],
        ),
        54,
        "practicing",
    ),
    "honest grinder: 12 mediums, 7 on your own, 3 with help, 2 unfinished": (
        problems(
            12,
            lambda p, i: [
                attempt(p, 42 - 3 * i, GRINDER[i], Confidence.yes if i < 7 else Confidence.probably)
            ],
        ),
        70,
        "solid",
    ),
    "lapsed: a strong cold solver, then 4 months off": (
        solved(8, lambda i: 150 - 3 * i),
        77,
        "solid",
    ),
    "slow: 8 mediums on your own at about twice the target time": (
        solved(8, lambda i: 24 - 3 * i, minutes=45),
        62,
        "practicing",
    ),
    "easies only: 15 on your own": (solved(15, lambda i: 20 - i, E), 25, "learning"),
    "one easy, on your own, today": (solved(1, lambda i: 0, E), 8, "learning"),
}


@pytest.mark.parametrize(("histories", "expected", "band"), LEARNERS.values(), ids=LEARNERS)
def test_learners_rank_by_how_they_would_do_in_an_interview(histories, expected, band):
    assert (score(histories), rating(score(histories))) == (expected, band)


# Loopholes an independent review found in an earlier version; each stays closed.
def test_a_failure_lowers_a_lapsed_topic():
    lapsed = solved(8, lambda i: 150 + 3 * i)
    failed_today = solved(1, lambda i: 0, E, outcome=Outcome.unfinished)
    assert score(lapsed + failed_today) < score(lapsed)


def test_quick_fails_and_reading_solutions_add_no_coverage():
    cold = solved(2)
    quick_fails = solved(4, outcome=Outcome.unfinished, confidence=Confidence.not_yet, minutes=1)
    solutions = solved(4, outcome=Outcome.solution)
    assert score(cold + quick_fails) < score(cold)
    assert score(cold + solutions) < score(cold)


def test_redoing_daily_cant_outscore_first_tries():
    daily = problems(
        6,
        lambda p, i: (
            [attempt(p, 30, Outcome.solution)] + [attempt(p, d) for d in range(14, -1, -1)]
        ),
    )
    assert rating(score(daily)) == "practicing"
    assert score(daily) < score(solved(6))


def test_help_counts_well_below_solving_on_your_own():
    with_help = solved(6, outcome=Outcome.hint)
    unsure_but_alone = solved(6, confidence=Confidence.not_yet)
    assert rating(score(with_help)) == "practicing"
    assert rating(score(unsure_but_alone)) == "interview_ready"


def test_slower_is_lower_with_a_grace_past_the_target():
    by_speed = [score(solved(6, minutes=25 * ratio)) for ratio in (0.8, 1.5, 2, 3)]
    assert by_speed == sorted(by_speed, reverse=True) and len(set(by_speed)) == 4
    # a second over the 25-minute target is still in time
    assert score(solved(6, minutes=25 + 1 / 60)) == score(solved(6))


def test_easies_cant_pad_a_topic():
    assert rating(score(solved(30, difficulty=E) + solved(2))) == "practicing"


# Pieces of the model, pinned
@pytest.mark.parametrize(("gap", "expected"), [(0, 0.25), (30, 0.625), (90, 0.906)])
def test_a_redo_counts_more_the_longer_since_you_saw_the_problem(gap, expected):
    assert round(novelty(gap), 3) == expected


def test_a_problems_redos_count_no_more_than_half_a_first_try():
    problem = Problem(difficulty=M)
    history = [attempt(problem, 0.01 * (20 - i)) for i in range(20)]
    weights = [w for w, _ in _evidence(history, NOW)]
    assert sum(weights[1:]) <= 0.5 * QUALITY_WEIGHT[M] + 1e-9


@pytest.mark.parametrize(
    ("minutes", "expected"), [(10, 1), (30, 1), (50, 0.5), (75, 0.3), (500, 0.3), ("unknown", 1)]
)
def test_time_credit(minutes, expected):
    assert round(_time_factor(attempt(Problem(difficulty=M), 0, minutes=minutes)), 3) == expected


@pytest.mark.parametrize(
    ("difficulty", "outcome", "minutes", "counts"),
    [
        (M, Outcome.alone, 25, True),  # exactly on target
        (M, Outcome.alone, 30, True),  # within the 1.2x grace
        (M, Outcome.alone, 31, False),
        (H, Outcome.alone, 40, True),
        (M, Outcome.hint, 10, False),
        (E, Outcome.alone, 5, False),  # easies don't prove a topic
        (M, Outcome.alone, "unknown", False),
    ],
)
def test_first_try_in_time(difficulty, outcome, minutes, counts):
    later_redo = attempt(Problem(difficulty=difficulty), 0)
    history = [attempt(later_redo.problem, 5, outcome, minutes=minutes), later_redo]
    assert _first_try_in_time(history) is counts


def test_coverage_counts_problems_you_got_to_an_answer():
    tried = solved(3, outcome=Outcome.unfinished) + solved(2, outcome=Outcome.solution)
    assert topic(tried + solved(1, outcome=Outcome.hint)).points == 2


def test_easies_fill_at_most_a_quarter_of_the_target():
    assert topic(solved(12, difficulty=E) + solved(2)).points == 7
    assert topic(solved(1, difficulty=E), target=1).points == 1  # rounds up, so tiny topics fill


@pytest.mark.parametrize(
    ("confidence", "expected"),
    [(Confidence.yes, 100), (Confidence.probably, 95), (Confidence.not_yet, 90), (None, 95)],
)
def test_confidence_nudges_credit(confidence, expected):
    assert topic(solved(1, lambda i: 0, confidence=confidence)).quality == expected


@pytest.mark.parametrize(
    ("days_ago", "expected"), [(-1, 100), (0, 100), (30, 100), (90, 85), (360, 63)]
)
def test_credit_fades_toward_sixty_percent_after_a_month(days_ago, expected):
    # a start after `at` (clock skew) doesn't count as fresher than now
    assert topic(solved(1, lambda i: days_ago)).quality == expected


def test_checklist_and_rating_always_agree():
    # the category page ticks three boxes; all three must mean Interview-ready, and only then
    rng = random.Random(1)
    for _ in range(500):
        histories = [
            [
                attempt(
                    problem,
                    rng.uniform(0, 200),
                    rng.choice(list(Outcome)),
                    rng.choice([*Confidence, None]),
                    rng.uniform(5, 80),
                )
                for _ in range(rng.randint(1, 3))
            ]
            for problem in [
                Problem(difficulty=rng.choice([E, M, H])) for _ in range(rng.randint(1, 10))
            ]
        ]
        for h in histories:
            h.sort(key=lambda a: a.started_at)
        t = topic(histories)
        ticked = t.points >= t.target and t.quality >= READY and t.first_tries >= FIRST_TRIES_NEEDED
        assert ticked == (rating(t.score) == "interview_ready")


def test_topic_without_attempts_is_unstarted():
    t = topic([])
    assert (t.score, t.quality, t.points) == (None, None, 0)


@pytest.mark.parametrize(
    ("free", "expected"),
    [
        ({E: 40, M: 120, H: 50}, 12),
        ({E: 0, M: 3, H: 1}, 6),  # Intervals' four free problems: 9 points
        ({E: 1, M: 0, H: 0}, 1),
    ],
)
def test_small_topics_target_two_thirds_of_their_points(free, expected):
    assert topic_target(free) == expected
