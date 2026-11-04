from datetime import datetime

from pydantic import BaseModel, Field

from app.models import Difficulty


class CategoryRef(BaseModel):
    slug: str
    name: str


class ProblemOut(BaseModel):
    id: int
    leetcode_id: int | None
    slug: str
    title: str
    url: str
    difficulty: Difficulty
    ac_rate: float | None
    paid_only: bool
    is_custom: bool
    categories: list[CategoryRef]
    tags: list[str]
    attempt_count: int
    best_score: int | None
    last_attempt_at: datetime | None


class ProblemPage(BaseModel):
    total: int
    items: list[ProblemOut]


class ProblemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    difficulty: Difficulty
    url: str | None = None
    tag_slugs: list[str] = []
