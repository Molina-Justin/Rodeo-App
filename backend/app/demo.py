"""Copy your problems into a scratch data dir and fill it with made-up attempts.

RODEO_DATA_DIR=/tmp/rodeo-demo uv run python -m app.demo ../data/rodeo.db
"""

import random
import sqlite3
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import delete, select

from app.config import DB_PATH
from app.db import Session
from app.models import Attempt, AttemptStatus, Confidence, Outcome, Problem, Trip
from app.scoring import TARGET_MINUTES, attempt_score

DAYS = 180


def main(source: Path) -> None:
    if source.resolve() == DB_PATH.resolve():
        sys.exit("Set RODEO_DATA_DIR to a scratch folder: the demo replaces every attempt in it.")
    with sqlite3.connect(source) as src, sqlite3.connect(DB_PATH) as dst:
        src.backup(dst)

    rng = random.Random(7)
    now = datetime.now(UTC)
    with Session() as session:
        session.execute(delete(Attempt))
        pool = list(
            session.scalars(
                select(Problem).where(Problem.paid_only.is_(False), Problem.leetcode_id <= 400)
            )
        )
        rng.shuffle(pool)
        for day in range(DAYS, -1, -1):
            if rng.random() < 0.35:
                continue
            skill = 1 - day / DAYS  # 0 at the start, 1 today
            for _ in range(rng.randint(1, 3)):
                problem = rng.choice(pool[: 30 + int(skill * 120)])
                outcome = rng.choices(list(Outcome), [0.2 + skill, 0.35, 0.25, 0.5 - 0.4 * skill])[
                    0
                ]
                alone = outcome == Outcome.alone
                confidence = rng.choices(
                    list(Confidence), [0.6, 0.3, 0.1] if alone else [0.1, 0.4, 0.5]
                )[0]
                tripped = rng.sample(list(Trip), rng.choice([0, 1] if alone else [0, 1, 1, 2]))
                target = TARGET_MINUTES[problem.difficulty] * 60
                duration = int(target * rng.uniform(0.5, 2.2 - skill))
                session.add(
                    Attempt(
                        problem=problem,
                        status=AttemptStatus.logged,
                        started_at=now - timedelta(days=day, minutes=rng.randint(0, 600)),
                        duration_sec=duration,
                        outcome=outcome,
                        confidence=confidence,
                        tripped=tripped,
                        score=attempt_score(problem.difficulty, outcome, duration),
                    )
                )
        session.commit()
        print(f"Logged {session.query(Attempt).count()} made-up attempts in {DB_PATH}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
