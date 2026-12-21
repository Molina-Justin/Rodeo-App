import http.client
import json
import threading
import time
import urllib.error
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


REQUEST_DEADLINE = 15  # seconds, wall clock per request


class LeetCodeUnavailable(Exception):
    pass


def _post(request: urllib.request.Request) -> dict:
    """POST with a wall-clock deadline.

    LeetCode sometimes stalls a connection for ~5 minutes, and urllib's timeout is per read so it
    never fires. The request runs on a daemon thread we can stop waiting for; a stalled thread
    lingers until LeetCode drops it but never blocks the sync or interpreter exit.
    """
    result: dict = {}

    def run():
        try:
            with urllib.request.urlopen(request, timeout=REQUEST_DEADLINE) as response:
                result["data"] = json.load(response)
        except Exception as error:
            result["error"] = error

    worker = threading.Thread(target=run, daemon=True)
    worker.start()
    worker.join(REQUEST_DEADLINE)
    if worker.is_alive():
        raise TimeoutError("LeetCode request stalled")
    if "error" in result:
        raise result["error"]
    return result["data"]


def fetch_page(skip: int, limit: int, attempts: int = 3) -> dict:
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
    # a stalled or dropped page is retried on a fresh connection, which goes straight through
    for attempt in range(attempts):
        try:
            return _post(request)["data"]["problemsetQuestionList"]
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError) as error:
            if attempt == attempts - 1:
                raise LeetCodeUnavailable(
                    "LeetCode didn't respond. Check your connection and try again."
                ) from error
            time.sleep(attempt + 1)
    raise AssertionError("unreachable")


def fetch_all(page_size: int = 100) -> list[dict]:  # LeetCode caps pages at 100 rows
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
    by_number = {p.leetcode_id: p for p in problems.values() if p.leetcode_id is not None}

    for q in questions:
        for t in q["topicTags"]:
            tags.setdefault(t["slug"], Tag(slug=t["slug"])).name = t["name"]

        number = int(q["frontendQuestionId"]) if q["frontendQuestionId"].isdigit() else None
        # LeetCode renames slugs now and then; the number keeps the problem and its attempts
        problem = problems.get(q["titleSlug"]) or by_number.get(number) or Problem()
        problem.slug = q["titleSlug"]
        problem.leetcode_id = number
        problem.title = q["title"].strip()  # some LeetCode titles carry stray spaces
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


def snapshot(path: str) -> None:
    """The whole catalog as gzipped JSON, for the hosted demo (app.demo.CATALOG)."""
    import gzip

    questions = fetch_all()
    with gzip.open(path, "wt") as file:
        json.dump(questions, file)
    print(f"Saved {len(questions)} problems to {path}")


if __name__ == "__main__":
    import sys

    if sys.argv[1:2] == ["--snapshot"]:
        snapshot(sys.argv[2])
        sys.exit()

    from app.db import Session as SessionLocal
    from app.db import migrate

    migrate()
    with SessionLocal() as session:
        print(f"Synced {sync_problems(session)} problems")
