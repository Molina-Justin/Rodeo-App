import pytest

from app.models import Difficulty, Help, Result
from app.scoring import attempt_score, rating

FAST = 60  # well under every target


@pytest.mark.parametrize(
    ("result", "help", "expected"),
    [
        (Result.solved, Help.none, 100),
        (Result.solved, Help.hint, 80),
        (Result.solved, Help.ai, 65),
        (Result.solved, Help.solution, 45),
        (Result.partial, Help.none, 55),
        (Result.partial, Help.hint, 45),
        (Result.partial, Help.ai, 35),
        (Result.partial, Help.solution, 25),
        (Result.unsolved, Help.none, 10),
        (Result.unsolved, Help.hint, 10),
        (Result.unsolved, Help.ai, 10),
        (Result.unsolved, Help.solution, 10),
    ],
)
def test_every_table_cell(result, help, expected):
    assert attempt_score(Difficulty.medium, result, help, FAST) == expected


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
    assert attempt_score(difficulty, Result.solved, Help.none, int(minutes * 60)) == expected


def test_score_never_goes_below_zero():
    assert attempt_score(Difficulty.easy, Result.unsolved, Help.none, 60 * 60) == 0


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
