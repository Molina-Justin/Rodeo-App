from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, select

from app import queue
from app.db import DbSession
from app.models import PlanItem, Problem
from app.problems import load_categories
from app.routers.problems import _out, _select
from app.schemas import PlanPreview, PlanRow, ProblemOut, QueuePaste, QueuePromptOut, QueueSet

router = APIRouter(prefix="/api/queue")


def _problems(session, ids: list[int]) -> dict[int, ProblemOut]:
    categories = load_categories(session)
    rows = session.execute(_select().where(Problem.id.in_(ids)))
    return {row[0].id: _out(row, categories) for row in rows}


@router.get("")
def get_queue(session: DbSession) -> list[ProblemOut]:
    ids = queue.queue_ids(session)
    problems = _problems(session, ids)
    return [problems[i] for i in ids]


@router.put("")
def set_queue(body: QueueSet, session: DbSession) -> list[ProblemOut]:
    ids = list(dict.fromkeys(body.problem_ids))
    if set(ids) - set(session.scalars(select(Problem.id).where(Problem.id.in_(ids)))):
        raise HTTPException(404, "Problem not found")
    session.execute(delete(PlanItem).where(PlanItem.plan_id == queue.UP_NEXT))
    session.add_all(
        PlanItem(plan_id=queue.UP_NEXT, problem_id=pid, position=i) for i, pid in enumerate(ids)
    )
    session.commit()
    return get_queue(session)


@router.get("/prompt")
def get_prompt(session: DbSession) -> QueuePromptOut:
    return QueuePromptOut(markdown=queue.prompt(session, datetime.now(UTC)))


@router.post("/preview")
def preview(body: QueuePaste, session: DbSession) -> PlanPreview:
    """Reads a pasted reply; applies nothing (the client PUTs the rows it keeps)."""
    try:
        reply, found = queue.parse_reply(body.text)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    rows, warnings = queue.resolve(session, reply)
    if found > 1:
        warnings.insert(0, f"Found {found} plans in the reply; used the last.")
    problems = _problems(session, [r["problem_id"] for r in rows if r["problem_id"]])
    return PlanPreview(
        summary=reply.summary[: queue.SUMMARY_CHARS] if reply.summary else None,
        rows=[PlanRow(**r, problem=problems.get(r["problem_id"])) for r in rows],
        warnings=warnings,
    )
