from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

from app.models import AttemptStatus, Confidence, Difficulty, Outcome, RecordingStatus, Trip
from app.scoring import Rating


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
    best_outcome: Outcome | None


class ProblemPage(BaseModel):
    total: int
    items: list[ProblemOut]


class ProblemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    difficulty: Difficulty
    url: str | None = None
    tag_slugs: list[str] = []


class ProblemRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    url: str
    difficulty: Difficulty


class RecordingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    mime: str
    duration_sec: float | None
    status: RecordingStatus
    error: str | None
    transcript: str | None


class AttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    problem: ProblemRef
    status: AttemptStatus
    started_at: datetime
    ended_at: datetime | None
    duration_sec: int | None
    outcome: Outcome | None
    confidence: Confidence | None
    tripped: list[Trip]
    code: str | None
    language: str | None
    notes_md: str | None
    score: int | None
    recordings: list[RecordingOut]


# each tag once, in the order picked
Trips = Annotated[list[Trip], AfterValidator(lambda trips: list(dict.fromkeys(trips)))]


def _not_future(moment: datetime) -> datetime:
    # a few minutes of slack for clock skew; a later start would drop out of today's scores
    if moment.astimezone(UTC) > datetime.now(UTC) + timedelta(minutes=5):
        raise ValueError("The start time is in the future. Pick when you started.")
    return moment


Started = Annotated[datetime, AfterValidator(_not_future)]


class AttemptStart(BaseModel):
    problem_id: int


class AttemptLog(BaseModel):
    started_at: Started | None = None  # editable date; defaults to when the timer started
    duration_sec: int = Field(ge=1, le=24 * 60 * 60)
    outcome: Outcome
    confidence: Confidence
    tripped: Trips  # [] when nothing did
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None


class AttemptUpdate(BaseModel):
    started_at: Started | None = None
    duration_sec: int | None = Field(default=None, ge=1, le=24 * 60 * 60)
    outcome: Outcome | None = None
    confidence: Confidence | None = None
    tripped: Trips | None = None
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None

    @model_validator(mode="after")
    def _answers_stay_set(self):
        # the score needs these; only code and notes can be cleared
        for name in ("started_at", "duration_sec", "outcome", "confidence", "tripped"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} can't be empty")
        return self


class SolvedCount(BaseModel):
    solved: int
    total: int


class WeekStats(BaseModel):
    start: date
    attempts: int
    # median seconds to solve, None when nothing of that difficulty was solved that week
    solve_sec: dict[Difficulty, int | None]


class ReadyNeeds(BaseModel):
    quality: int
    first_tries: int


class CategoryStats(BaseModel):
    slug: str
    name: str
    # roadmap edges, for drawing the topic map
    parents: list[str]
    counts: dict[Difficulty, SolvedCount]
    # docs/PLAN.md "Topic score": quality x coverage, below Interview-ready until ready_needs met
    score: int | None
    rating: Rating
    quality: int | None
    points: int
    target: int
    first_tries: int
    # score at the end of each week in Stats.weeks
    trend: list[int | None]


class DueItem(BaseModel):
    problem_id: int
    leetcode_id: int | None
    title: str
    url: str
    difficulty: Difficulty
    # the latest attempt's
    outcome: Outcome | None
    due: date
    days_late: int


class ReviewStats(BaseModel):
    # docs/PLAN.md "Review schedule": today's reviews, most days late first, at most per_day
    # counting reviewed_today; a problem with a running attempt is left out
    items: list[DueItem]
    due: int  # every problem due today or earlier, uncapped
    reviewed_today: int
    per_day: int
    next_due: date | None  # the earliest due date after today


class Stats(BaseModel):
    counts: dict[Difficulty, SolvedCount]
    # problems solved for the first time in the last 30 days
    newly_solved: int
    # how often each tag was picked over the last 30 days
    tripped: dict[Trip, int]
    attempts: int
    streak: int
    # attempts per local day over the last year; days without any are left out
    days: dict[date, int]
    # problems solved per local day, same window
    solved_days: dict[date, int]
    weeks: list[WeekStats]
    # every topic's score averaged (unstarted ones as 0) at the end of each week in `weeks`
    readiness: list[int | None]
    # median seconds to solve over the last 30 days, against the target time
    solve_sec: dict[Difficulty, int | None]
    target_min: dict[Difficulty, int]
    review: ReviewStats
    categories: list[CategoryStats]
    # what Interview-ready asks for beyond the score
    ready_needs: ReadyNeeds
    # the one category each attempted problem is scored under
    topic_of: dict[int, str]


class BackupOut(BaseModel):
    name: str
    kind: Literal["daily", "before-restore"]
    created_at: datetime
    size_bytes: int
    attempts: int
    recordings: int


class ConfigOut(BaseModel):
    demo: bool
    repo_url: str  # the demo banner's "Run your own copy" link; empty for none


class CatalogOut(BaseModel):
    problems: int
    synced_at: datetime | None


class ExportOut(BaseModel):
    markdown: str
    attempts: int


class QueueSet(BaseModel):
    problem_ids: list[int] = Field(max_length=500)  # the whole new order


class QueuePromptOut(BaseModel):
    markdown: str


class QueuePaste(BaseModel):
    text: str = Field(max_length=200_000)


class PlanRow(BaseModel):
    given: str  # the reply's slug, normalised
    why: str | None
    # matched, or the suggestion when `note` asks "Did you mean"; None when nothing came close
    problem: ProblemOut | None
    checked: bool  # unchecked rows explain why in `note`
    note: str | None
    known: bool


class PlanPreview(BaseModel):
    summary: str | None
    rows: list[PlanRow]
    warnings: list[str]
