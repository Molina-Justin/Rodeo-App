from collections import Counter
from datetime import date, datetime, time, timedelta
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from app.db import DbSession
from app.export import render, title
from app.models import Attempt, AttemptStatus, Problem, Recording
from app.problems import in_category, load_categories
from app.schemas import ExportOut

router = APIRouter(prefix="/api/export")


def _midnight(day: date) -> datetime:
    # dates are the user's, and the server runs in their time zone
    return datetime.combine(day, time()).astimezone()


def _numbers(session, problem_ids: set[int]) -> dict[int, int]:
    """Each attempt's place among its problem's logged attempts, counting from 1."""
    rows = session.execute(
        select(Attempt.id, Attempt.problem_id)
        .where(Attempt.status == AttemptStatus.logged, Attempt.problem_id.in_(problem_ids))
        .order_by(Attempt.started_at)
    )
    seen: Counter[int] = Counter()
    numbers = {}
    for attempt_id, problem_id in rows:
        seen[problem_id] += 1
        numbers[attempt_id] = seen[problem_id]
    return numbers


@router.get("")
def export(
    session: DbSession,
    attempt: int | None = None,
    problem: int | None = None,
    category: Annotated[list[str] | None, Query()] = None,
    since: date | None = None,
    until: date | None = None,
) -> ExportOut:
    """One scope at most: an attempt, a problem, or categories. None exports everything."""
    if sum(scope is not None for scope in (attempt, problem, category)) > 1:
        raise HTTPException(422, "Pick one of attempt, problem or category.")
    categories = load_categories(session)
    query = (
        select(Attempt)
        .join(Attempt.problem)
        .where(Attempt.status == AttemptStatus.logged)
        .options(
            selectinload(Attempt.problem).selectinload(Problem.tags),
            selectinload(Attempt.recordings).selectinload(Recording.segments),
        )
        .order_by(Attempt.started_at)
    )
    problem_ids: set[int] = set()
    if attempt is not None:
        found = session.get(Attempt, attempt)
        if not found or found.status != AttemptStatus.logged:
            raise HTTPException(404, "Attempt not found")
        query = query.where(Attempt.id == attempt)
        problem_ids.add(found.problem_id)
    elif problem is not None:
        found = session.get(Problem, problem)
        if not found:
            raise HTTPException(404, "Problem not found")
        query = query.where(Attempt.problem_id == problem)
        scope = f"all attempts on {title(found)}"
    elif category:
        chosen = [c for c in categories if c.slug in category]
        if unknown := set(category) - {c.slug for c in chosen}:
            raise HTTPException(422, f"Unknown category: {', '.join(sorted(unknown))}")
        query = query.where(or_(*(in_category(c, categories) for c in chosen)))
        scope = "attempts in " + ", ".join(c.name for c in chosen)
    else:
        scope = "all attempts"
    if since:
        query = query.where(Attempt.started_at >= _midnight(since))
    if until:
        query = query.where(Attempt.started_at < _midnight(until + timedelta(days=1)))

    attempts = list(session.scalars(query))
    numbers = _numbers(session, problem_ids | {a.problem_id for a in attempts})
    if attempt is not None:
        scope = f"attempt {numbers[attempt]} on {title(found.problem)}"
    markdown = render(attempts, numbers, categories, scope, since, until)
    return ExportOut(markdown=markdown, attempts=len(attempts))
