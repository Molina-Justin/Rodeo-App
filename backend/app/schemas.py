from datetime import date, datetime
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
    note: str | None
    code: str | None
    language: str | None
    notes_md: str | None
    score: int | None
    recordings: list[RecordingOut]


# each tag once, in the order picked
Trips = Annotated[list[Trip], AfterValidator(lambda trips: list(dict.fromkeys(trips)))]


class AttemptStart(BaseModel):
    problem_id: int


class AttemptLog(BaseModel):
    started_at: datetime | None = None  # editable date; defaults to when the timer started
    duration_sec: int = Field(ge=1, le=24 * 60 * 60)
    outcome: Outcome
    confidence: Confidence
    tripped: Trips  # [] when nothing did
    note: str | None = None
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None


class AttemptUpdate(BaseModel):
    started_at: datetime | None = None
    duration_sec: int | None = Field(default=None, ge=1, le=24 * 60 * 60)
    outcome: Outcome | None = None
    confidence: Confidence | None = None
    tripped: Trips | None = None
    note: str | None = None
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None

    @model_validator(mode="after")
    def _answers_stay_set(self):
        # the score needs these; only the note, code and notes can be cleared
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


class CategoryStats(BaseModel):
    slug: str
    name: str
    # roadmap edges, for drawing the topic map
    parents: list[str]
    counts: dict[Difficulty, SolvedCount]
    score: int | None
    rating: Rating
    # score at the end of each week in Stats.weeks
    trend: list[int | None]


class Stats(BaseModel):
    counts: dict[Difficulty, SolvedCount]
    # how often each tag was picked over the last 30 days
    tripped: dict[Trip, int]
    attempts: int
    streak: int
    weeks: list[WeekStats]
    categories: list[CategoryStats]


class BackupOut(BaseModel):
    name: str
    kind: Literal["daily", "before-restore"]
    created_at: datetime
    size_bytes: int
    attempts: int
    recordings: int


class CatalogOut(BaseModel):
    problems: int
    synced_at: datetime | None


class ExportOut(BaseModel):
    markdown: str
    attempts: int
