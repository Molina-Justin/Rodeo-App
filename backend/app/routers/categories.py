from fastapi import APIRouter

from app.db import DbSession
from app.problems import load_categories
from app.schemas import CategoryRef

router = APIRouter(prefix="/api/categories")


@router.get("")
def list_categories(session: DbSession) -> list[CategoryRef]:
    return [CategoryRef(slug=c.slug, name=c.name) for c in load_categories(session)]
