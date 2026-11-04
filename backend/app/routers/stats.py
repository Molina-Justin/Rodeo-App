from datetime import UTC, datetime

from fastapi import APIRouter

from app.db import DbSession
from app.schemas import Stats
from app.stats import build_stats

router = APIRouter(prefix="/api/stats")


@router.get("")
def get_stats(session: DbSession) -> Stats:
    return build_stats(session, datetime.now(UTC))
