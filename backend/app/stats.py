from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from statistics import median

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, selectinload

from app.models import SOLVED, Attempt, AttemptStatus, Confidence, Difficulty, Problem
from app.problems import categories_for, in_category, load_categories
from app.schemas import CategoryStats, RedoItem, SolvedCount, Stats, WeekStats
from app.scoring import TARGET_MINUTES, category_score, rating

MIN_WEEKS = 12
RECENT_DAYS = 30
ACTIVITY_WEEKS = 26


def local_date(moment: datetime) -> date:
    # the server runs on the user's machine, so its time zone is theirs
    return moment.astimezone().date()


def _week_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _counts(session: Session, *where: ColumnElement[bool]) -> dict[Difficulty, SolvedCount]:
    solved = select(Attempt.problem_id).where(
        Attempt.status == AttemptStatus.logged, Attempt.outcome.in_(SOLVED)
    )
    rows = session.execute(
        select(Problem.difficulty, func.count(), func.count().filter(Problem.id.in_(solved)))
        .where(*where)
        .group_by(Problem.difficulty)
    )
    counts = {d: SolvedCount(solved=0, total=0) for d in Difficulty}
    for difficulty, total, solved_count in rows:
        counts[difficulty] = SolvedCount(solved=solved_count, total=total)
    return counts


def _streak(days: set[date], today: date) -> int:
    """Practice days in a row, ending today, or yesterday while today is still open."""
    day = today if today in days else today - timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    return streak


def _median(values: list[int]) -> int | None:
    return round(median(values)) if values else None


def _mean(values: list[int | None]) -> int | None:
    scored = [v for v in values if v is not None]
    return round(sum(scored) / len(scored)) if scored else None


def _score_at(attempts: list[Attempt], at: datetime) -> int | None:
    # attempts are in start order, so each problem keeps its latest
    latest = {a.problem_id: a for a in attempts if a.started_at <= at}
    return category_score(list(latest.values()), at)


def build_stats(session: Session, now: datetime) -> Stats:
    attempts = list(
        session.scalars(
            select(Attempt)
            .where(Attempt.status == AttemptStatus.logged)
            .options(selectinload(Attempt.problem).selectinload(Problem.tags))
            .order_by(Attempt.started_at)
        )
    )
    by_week = defaultdict(list)
    for a in attempts:
        by_week[_week_of(local_date(a.started_at))].append(a)

    this_week = _week_of(local_date(now))
    first = min([*by_week, this_week - timedelta(weeks=MIN_WEEKS - 1)])
    starts = [first + timedelta(weeks=i) for i in range((this_week - first).days // 7 + 1)]
    # the current week's trend point is now, so a category's trend ends on its score
    ends = [min(datetime.combine(s + timedelta(weeks=1), time()).astimezone(), now) for s in starts]

    weeks = [
        WeekStats(
            start=start,
            attempts=len(by_week[start]),
            solve_sec={
                d: _median(
                    [
                        a.duration_sec
                        for a in by_week[start]
                        if a.outcome in SOLVED and a.problem.difficulty == d
                    ]
                )
                for d in Difficulty
            },
        )
        for start in starts
    ]

    categories = load_categories(session)
    members = {a.problem_id: categories_for(a.problem, categories) for a in attempts}
    category_stats = []
    for category in categories:
        mine = [a for a in attempts if category in members[a.problem_id]]
        trend = [_score_at(mine, end) for end in ends]
        category_stats.append(
            CategoryStats(
                slug=category.slug,
                name=category.name,
                parents=category.parent_slugs,
                counts=_counts(session, in_category(category, categories)),
                score=trend[-1],
                rating=rating(trend[-1]),
                trend=trend,
            )
        )

    recent = [a for a in attempts if now - a.started_at <= timedelta(days=RECENT_DAYS)]
    first_solved = {}
    for a in attempts:
        if a.outcome in SOLVED:
            first_solved.setdefault(a.problem_id, a.started_at)
    latest = {a.problem_id: a for a in attempts}
    since = local_date(now) - timedelta(weeks=ACTIVITY_WEEKS)
    return Stats(
        counts=_counts(session),
        newly_solved=sum(now - at <= timedelta(days=RECENT_DAYS) for at in first_solved.values()),
        tripped=Counter(trip for a in recent for trip in a.tripped),
        attempts=len(attempts),
        streak=_streak({local_date(a.started_at) for a in attempts}, local_date(now)),
        days=Counter(d for a in attempts if (d := local_date(a.started_at)) > since),
        weeks=weeks,
        readiness=[_mean([c.trend[i] for c in category_stats]) for i in range(len(starts))],
        solve_sec={
            d: _median(
                [
                    a.duration_sec
                    for a in recent
                    if a.outcome in SOLVED and a.problem.difficulty == d
                ]
            )
            for d in Difficulty
        },
        target_min=TARGET_MINUTES,
        redo=[
            RedoItem(
                problem_id=a.problem_id,
                leetcode_id=a.problem.leetcode_id,
                title=a.problem.title,
                url=a.problem.url,
                difficulty=a.problem.difficulty,
                outcome=a.outcome,
                attempted_at=a.started_at,
            )
            for a in sorted(latest.values(), key=lambda a: a.started_at)
            if a.confidence == Confidence.not_yet
        ],
        categories=category_stats,
    )
