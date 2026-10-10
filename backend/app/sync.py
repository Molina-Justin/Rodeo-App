import json
import urllib.request
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Difficulty, Problem, Tag

# LeetCode's public, unofficial GraphQL endpoint — verified 2026-10-10
URL = "https://leetcode.com/graphql"
QUERY = """
query q($skip: Int, $limit: Int) {
  problemsetQuestionList: questionList(categorySlug: "", limit: $limit, skip: $skip, filters: {}) {
    total: totalNum
    questions: data {
      frontendQuestionId: questionFrontendId
      title
      titleSlug
      difficulty
      acRate
      paidOnly: isPaidOnly
      topicTags { name slug }
    }
  }
}
"""


def fetch_page(skip: int, limit: int) -> dict:
    body = json.dumps({"query": QUERY, "variables": {"skip": skip, "limit": limit}}).encode()
    request = urllib.request.Request(
        URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Referer": "https://leetcode.com/problemset/",
            # Cloudflare rejects urllib's default User-Agent with 403
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)["data"]["problemsetQuestionList"]


def fetch_all(page_size: int = 1000) -> list[dict]:
    questions: list[dict] = []
    while True:
        page = fetch_page(len(questions), page_size)
        questions += page["questions"]
        if not page["questions"] or len(questions) >= page["total"]:
            return questions


def upsert_problems(session: Session, questions: list[dict]) -> int:
    now = datetime.now(UTC)
    tags = {t.slug: t for t in session.scalars(select(Tag))}
    problems = {p.slug: p for p in session.scalars(select(Problem))}

    for q in questions:
        for t in q["topicTags"]:
            tags.setdefault(t["slug"], Tag(slug=t["slug"])).name = t["name"]

        problem = problems.get(q["titleSlug"]) or Problem(slug=q["titleSlug"])
        problem.leetcode_id = (
            int(q["frontendQuestionId"]) if q["frontendQuestionId"].isdigit() else None
        )
        problem.title = q["title"]
        problem.url = f"https://leetcode.com/problems/{q['titleSlug']}/"
        problem.difficulty = Difficulty(q["difficulty"].lower())
        problem.ac_rate = q["acRate"]
        problem.paid_only = q["paidOnly"]
        problem.synced_at = now
        problem.tags = [tags[t["slug"]] for t in q["topicTags"]]
        session.add(problem)

    session.commit()
    return len(questions)


def sync_problems(session: Session) -> int:
    return upsert_problems(session, fetch_all())


if __name__ == "__main__":
    from app.db import Session as SessionLocal
    from app.db import migrate

    migrate()
    with SessionLocal() as session:
        print(f"Synced {sync_problems(session)} problems")
