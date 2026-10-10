import json
from pathlib import Path

from sqlalchemy import func, select

from app import sync
from app.db import Session, migrate
from app.models import Difficulty, Problem, Tag

PAGE = json.loads((Path(__file__).parent / "fixtures" / "leetcode_page.json").read_text())["data"][
    "problemsetQuestionList"
]


def test_upsert_problems_is_idempotent_and_updates_tag_names():
    migrate()
    with Session() as session:
        placeholder = session.scalar(select(Tag).where(Tag.slug == "heap-priority-queue"))
        placeholder = placeholder or Tag(slug="heap-priority-queue")
        placeholder.name = "Heap Priority Queue"
        session.add(placeholder)
        session.commit()

        sync.upsert_problems(session, PAGE["questions"])
        sync.upsert_problems(session, PAGE["questions"])

        assert session.scalar(select(func.count()).select_from(Problem)) == 3
        kth = session.scalar(
            select(Problem).where(Problem.slug == "kth-largest-element-in-an-array")
        )
        assert kth.leetcode_id == 215
        assert kth.difficulty is Difficulty.medium
        assert kth.url == "https://leetcode.com/problems/kth-largest-element-in-an-array/"
        assert "Heap (Priority Queue)" in {t.name for t in kth.tags}


def test_fetch_all_pages_until_total(monkeypatch):
    questions = PAGE["questions"]
    monkeypatch.setattr(
        sync,
        "fetch_page",
        lambda skip, limit: {"total": 3, "questions": questions[skip : skip + limit]},
    )
    assert sync.fetch_all(page_size=2) == questions
