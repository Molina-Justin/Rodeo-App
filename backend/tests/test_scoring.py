import pytest

from app.models import Difficulty, Outcome
from app.scoring import attempt_score, rating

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
