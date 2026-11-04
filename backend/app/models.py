from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import JSON, Column, DateTime, Enum, ForeignKey, String, Table, Text, TypeDecorator
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class UtcDateTime(TypeDecorator):
    """SQLite drops timezones: store naive UTC, hand back aware UTC so the API always sends `Z`."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(UTC).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=UTC) if value is not None else None


class Base(DeclarativeBase):
    type_annotation_map = {datetime: UtcDateTime}


class Difficulty(StrEnum):
    easy = "easy"
    medium = "medium"
    hard = "hard"


class AttemptStatus(StrEnum):
    in_progress = "in_progress"
    logged = "logged"


class Outcome(StrEnum):
    """How did it go?"""

    alone = "alone"
    hint = "hint"
    solution = "solution"
    unfinished = "unfinished"


SOLVED = (Outcome.alone, Outcome.hint, Outcome.solution)


class Confidence(StrEnum):
    """Could you redo it cold, say next week?"""

    yes = "yes"
    probably = "probably"
    not_yet = "not_yet"


class Trip(StrEnum):
    """What tripped you up? Any of them, or none."""

    understanding = "understanding"
    approach = "approach"
    edge_cases = "edge_cases"
    bugs = "bugs"
    complexity = "complexity"
    time = "time"


class RecordingStatus(StrEnum):
    queued = "queued"
    processing = "processing"
    done = "done"
    failed = "failed"


def _enum(cls: type[StrEnum]) -> Enum:
    return Enum(
        cls,
        native_enum=False,
        create_constraint=True,
        values_callable=lambda e: [m.value for m in e],
    )


category_tags = Table(
    "category_tags",
    Base.metadata,
    Column("category_id", ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)

problem_tags = Table(
    "problem_tags",
    Base.metadata,
    Column("problem_id", ForeignKey("problems.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Category(Base):
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String, unique=True)
    name: Mapped[str]
    position: Mapped[int]
    parent_slugs: Mapped[list[str]] = mapped_column(JSON, default=list)
    # explicit members for categories LeetCode has no tag for; overrides tag-derived categories
    problem_slugs: Mapped[list[str]] = mapped_column(JSON, default=list)
    tags: Mapped[list["Tag"]] = relationship(secondary=category_tags)


class Tag(Base):
    __tablename__ = "tags"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String, unique=True)
    name: Mapped[str]


class Problem(Base):
    __tablename__ = "problems"
    id: Mapped[int] = mapped_column(primary_key=True)
    leetcode_id: Mapped[int | None] = mapped_column(unique=True)
    slug: Mapped[str] = mapped_column(String, unique=True)
    title: Mapped[str]
    url: Mapped[str]
    difficulty: Mapped[Difficulty] = mapped_column(_enum(Difficulty))
    ac_rate: Mapped[float | None]
    paid_only: Mapped[bool] = mapped_column(default=False)
    is_custom: Mapped[bool] = mapped_column(default=False)
    synced_at: Mapped[datetime | None]
    tags: Mapped[list[Tag]] = relationship(secondary=problem_tags)
    attempts: Mapped[list["Attempt"]] = relationship(back_populates="problem")


class Attempt(Base):
    __tablename__ = "attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    problem_id: Mapped[int] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[AttemptStatus] = mapped_column(_enum(AttemptStatus))
    started_at: Mapped[datetime]
    ended_at: Mapped[datetime | None]
    duration_sec: Mapped[int | None]
    outcome: Mapped[Outcome | None] = mapped_column(_enum(Outcome))
    confidence: Mapped[Confidence | None] = mapped_column(_enum(Confidence))
    tripped: Mapped[list[Trip]] = mapped_column(JSON, default=list, server_default="[]")
    code: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str | None]
    notes_md: Mapped[str | None] = mapped_column(Text)
    score: Mapped[int | None]
    problem: Mapped[Problem] = relationship(back_populates="attempts")
    recordings: Mapped[list["Recording"]] = relationship(
        back_populates="attempt", cascade="all, delete-orphan", passive_deletes=True
    )


class Recording(Base):
    __tablename__ = "recordings"
    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("attempts.id", ondelete="CASCADE"), index=True
    )
    path: Mapped[str]
    mime: Mapped[str]
    duration_sec: Mapped[float | None]
    status: Mapped[RecordingStatus] = mapped_column(_enum(RecordingStatus))
    error: Mapped[str | None] = mapped_column(Text)
    attempt: Mapped[Attempt] = relationship(back_populates="recordings")
    segments: Mapped[list["TranscriptSegment"]] = relationship(
        order_by="TranscriptSegment.start", cascade="all, delete-orphan", passive_deletes=True
    )

    @property
    def transcript(self) -> str | None:
        """Plain text for reading: no timestamps, a paragraph break wherever the speaker paused."""
        if self.status != RecordingStatus.done:
            return None
        paragraphs: list[list[str]] = []
        last_end = None
        for segment in self.segments:
            if not paragraphs or segment.start - last_end > PARAGRAPH_GAP_SEC:
                paragraphs.append([])
            paragraphs[-1].append(segment.text.strip())
            last_end = segment.end
        return "\n\n".join(" ".join(p) for p in paragraphs)


PARAGRAPH_GAP_SEC = 2.5


class TranscriptSegment(Base):
    __tablename__ = "transcript_segments"
    id: Mapped[int] = mapped_column(primary_key=True)
    recording_id: Mapped[int] = mapped_column(
        ForeignKey("recordings.id", ondelete="CASCADE"), index=True
    )
    start: Mapped[float]
    end: Mapped[float]
    text: Mapped[str] = mapped_column(Text)
    # [{"w": word, "s": start, "e": end, "p": probability}] — export only, never shown in UI
    words_json: Mapped[list[dict]] = mapped_column(JSON, default=list)


class Plan(Base):
    """An ordered list of problems to do next; one for now, "Up next" (docs/PLAN.md "Up next")."""

    __tablename__ = "plans"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]


class PlanItem(Base):
    __tablename__ = "plan_items"
    plan_id: Mapped[int] = mapped_column(
        ForeignKey("plans.id", ondelete="CASCADE"), primary_key=True
    )
    problem_id: Mapped[int] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[int]
