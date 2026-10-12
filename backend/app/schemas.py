from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models import AttemptStatus, Difficulty, Feel, Help, RecordingStatus, Result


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
    result: Result | None
    help: Help | None
    feel: Feel | None
    struggle: str | None
    code: str | None
    language: str | None
    notes_md: str | None
    score: int | None
    recordings: list[RecordingOut]


class AttemptStart(BaseModel):
    problem_id: int


class AttemptLog(BaseModel):
    started_at: datetime | None = None  # editable date; defaults to when the timer started
    duration_sec: int = Field(ge=1, le=24 * 60 * 60)
    result: Result
    help: Help
    feel: Feel
    struggle: str | None = None
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None


class AttemptUpdate(BaseModel):
    started_at: datetime | None = None
    duration_sec: int | None = Field(default=None, ge=1, le=24 * 60 * 60)
    result: Result | None = None
    help: Help | None = None
    feel: Feel | None = None
    struggle: str | None = None
    code: str | None = None
    language: str | None = None
    notes_md: str | None = None

    @model_validator(mode="after")
    def _answers_stay_set(self):
        # the score needs these; only free-text fields can be cleared
        for name in ("started_at", "duration_sec", "result", "help", "feel"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} can't be empty")
        return self
