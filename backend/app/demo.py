"""Copy your problems into a scratch data dir and fill it with made-up attempts.

A dozen classics (`app.demo_content`) also get real code, notes and a think-aloud recording:
the clips saved in app/data/demo_audio when present, else read aloud by macOS's `say`
(silence elsewhere).

RODEO_DATA_DIR=/tmp/rodeo-demo uv run python -m app.demo ../data/rodeo.db
uv run python -m app.demo record   # save the clips with `say`, on a Mac, to commit
"""

import gzip
import json
import random
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path

import av
import numpy as np
from sqlalchemy import delete, func, select

from app.audio import AUDIO_DIR
from app.config import DATA_DIR, DB_PATH
from app.db import Session, migrate
from app.demo_content import CONTENT
from app.models import (
    Attempt,
    AttemptStatus,
    Confidence,
    Outcome,
    PlanItem,
    Problem,
    Recording,
    RecordingStatus,
    TranscriptSegment,
    Trip,
)
from app.problems import in_category, load_categories, primary_category
from app.queue import UP_NEXT
from app.scoring import TARGET_MINUTES, attempt_score
from app.seed import seed_categories
from app.sync import upsert_problems

DAYS = 180
WORDS_PER_SEC = 2.6
RATE = 24_000  # say's output and a rate Opus takes as is
BUNDLED = Path(__file__).parent / "data"
CATALOG = BUNDLED / "demo_catalog.json.gz"  # app.sync --snapshot
CLIPS = BUNDLED / "demo_audio"  # <slug>.webm and its timings, <slug>.json


def main(source: Path) -> None:
    if source.resolve() == DB_PATH.resolve():
        sys.exit("Set RODEO_DATA_DIR to a scratch folder: the demo replaces every attempt in it.")
    with sqlite3.connect(source) as src, sqlite3.connect(DB_PATH) as dst:
        src.backup(dst)
    migrate()  # the copy may predate this branch's tables
    shutil.rmtree(AUDIO_DIR, ignore_errors=True)
    with Session() as session:
        build(session, random.Random(7), datetime.now(UTC))
        print(f"Logged {session.query(Attempt).count()} made-up attempts in {DB_PATH}")


def seed_demo(now: datetime | None = None) -> None:
    """The hosted demo's starting data, from scratch in DB_PATH: the bundled catalog and made-up
    attempts dated back from now."""
    from app.db import engine

    engine.dispose()
    DB_PATH.unlink(missing_ok=True)
    migrate()
    with Session() as session:
        seed_categories(session)
        with gzip.open(CATALOG, "rt") as file:
            upsert_problems(session, json.load(file))
        build(session, random.Random(7), now or datetime.now(UTC))
    (DATA_DIR / "demo-built").touch()  # marks this data dir as the demo's to rebuild


def build(session, rng: random.Random, now: datetime) -> None:
    """Replace every attempt with ~180 days of made-up ones, and Up next with five problems."""
    session.execute(delete(Attempt))
    pool = list(
        session.scalars(
            select(Problem).where(Problem.paid_only.is_(False), Problem.leetcode_id <= 400)
        )
    )
    rng.shuffle(pool)
    classics = [p for p in pool if p.slug in CONTENT]
    knack = _knacks(session, rng)
    last_day = {}  # problem -> days ago it was last attempted
    not_yet = set()  # problems whose latest attempt said "Not yet", as Up next lists them
    for day in range(DAYS, -1, -1):
        if rng.random() < 0.35:
            continue
        skill = min(1.0, 1.5 * (1 - day / DAYS))  # 0 at the start, full for the last two months
        for _ in range(rng.randint(2, 4)):
            due = [p for p, last in last_day.items() if last - day >= 7]
            # redoing problems a week or more later grows with practice, Up next's first;
            # the classics get a quarter of the rest, so their content shows up
            if due and rng.random() < 0.15 + 0.45 * skill:
                problem = rng.choice([p for p in due if p in not_yet] or due)
            else:
                reach = pool[: 40 + int(skill * 200)]
                new = [p for p in reach if p not in last_day] or reach
                rested = [c for c in classics if last_day.get(c, DAYS + 7) - day >= 7]
                problem = rng.choice(rested if rested and rng.random() < 0.25 else new)
            last_day[problem] = day
            ease = min(1.0, skill * knack(problem))
            outcome = rng.choices(list(Outcome), [0.2 + 4 * ease, 0.35, 0.25, 0.5 - 0.45 * ease])[0]
            alone = outcome == Outcome.alone
            confidence = rng.choices(
                list(Confidence), [0.3 + 0.6 * ease, 0.3, 0.1] if alone else [0.1, 0.4, 0.5]
            )[0]
            (not_yet.add if confidence == Confidence.not_yet else not_yet.discard)(problem)
            tripped = rng.sample(list(Trip), rng.choice([0, 1] if alone else [0, 1, 1, 2]))
            target = TARGET_MINUTES[problem.difficulty] * 60
            duration = int(target * rng.uniform(0.5, 2.2 - 1.3 * ease))
            session.add(
                Attempt(
                    problem=problem,
                    status=AttemptStatus.logged,
                    started_at=now - timedelta(days=day, minutes=rng.randint(0, 600)),
                    duration_sec=duration,
                    outcome=outcome,
                    confidence=confidence,
                    tripped=tripped,
                    score=attempt_score(problem.difficulty, outcome, duration),
                )
            )
    # a few unseen problems to start Up next with; a small catalog may have none left,
    # then the ones tried longest ago
    session.execute(delete(PlanItem))
    unseen = [p for p in pool if p not in last_day]
    unseen += sorted(last_day, key=last_day.get, reverse=True)
    session.add_all(
        PlanItem(plan_id=UP_NEXT, problem_id=p.id, position=i) for i, p in enumerate(unseen[:5])
    )
    session.commit()
    _flesh_out(session, rng)


def _knacks(session, rng: random.Random):
    """How readily the made-up learner takes to each problem's topic, so some topics end up
    strong and others weak instead of all alike."""
    categories = load_categories(session)
    sizes = {
        c.slug: session.scalar(select(func.count(Problem.id)).where(in_category(c, categories)))
        for c in categories
    }
    aptitude = {c.slug: rng.uniform(0.4, 2.2) for c in categories}

    def knack(problem: Problem) -> float:
        topic = primary_category(problem, categories, sizes)
        return aptitude[topic.slug] if topic else 1.0

    return knack


def _flesh_out(session, rng: random.Random) -> None:
    """Code on most of a classic's attempts; notes and a recording on its latest."""
    for slug, content in CONTENT.items():
        attempts = session.scalars(
            select(Attempt)
            .join(Problem)
            .where(Problem.slug == slug)
            .order_by(Attempt.started_at.desc())
        ).all()
        for i, attempt in enumerate(attempts):
            if i == 0 or rng.random() < 0.6:
                attempt.code, attempt.language = content["code"], content["language"]
        if attempts and (latest := attempts[0]):
            latest.notes_md = content["notes"]
            if "transcript" in content:
                # named by slug, not attempt id: one file however often the demo is rebuilt,
                # and deleting an attempt (which removes "<id>-*") leaves it for other visitors
                name = f"demo-{slug}.webm"
                segments, duration = _clip(slug, content["transcript"], AUDIO_DIR / name)
                latest.recordings.append(
                    Recording(
                        path=name,
                        mime="audio/webm",
                        duration_sec=duration,
                        status=RecordingStatus.done,
                        segments=segments,
                    )
                )
    session.commit()


def _clip(slug: str, transcript: list[list[str]], path: Path):
    """A classic's think-aloud audio at `path`, and its timed segments and duration: the saved
    clip when there is one, else read aloud now. A rebuild keeps a file already there, which
    someone may be playing."""
    clip, timings = CLIPS / f"{slug}.webm", CLIPS / f"{slug}.json"
    if clip.exists() and timings.exists():
        saved = json.loads(timings.read_text())
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(clip, path)
        segments = [TranscriptSegment(**s) for s in saved["segments"]]
        return segments, saved["duration_sec"]
    segments, samples = recording_for(transcript)
    if not path.exists():
        _encode(path, samples)
    return segments, round(len(samples) / RATE, 1)


def record() -> None:
    """Save each classic's think-aloud clip and timings to app/data/demo_audio, to commit, so the
    hosted demo (no `say` there) has voices."""
    if not shutil.which("say"):
        sys.exit("Recording needs macOS's `say`. Run this on a Mac.")
    CLIPS.mkdir(exist_ok=True)
    for slug, content in CONTENT.items():
        if "transcript" not in content:
            continue
        segments, samples = recording_for(content["transcript"])
        _encode(CLIPS / f"{slug}.webm", samples)
        fields = ("start", "end", "text", "words_json")
        (CLIPS / f"{slug}.json").write_text(
            json.dumps(
                {
                    "duration_sec": round(len(samples) / RATE, 1),
                    "segments": [{f: getattr(s, f) for f in fields} for s in segments],
                }
            )
        )
        print(f"Saved {slug}")


def recording_for(
    paragraphs: list[list[str]], speak=None
) -> tuple[list[TranscriptSegment], np.ndarray]:
    """The transcript read sentence by sentence, with its segments timed to the audio.

    Sentences are 0.4 s apart and paragraphs 3 s, past PARAGRAPH_GAP_SEC so the transcript breaks.
    """
    speak = speak or _say
    chunks, segments, t = [_quiet(1.0)], [], 1.0
    for paragraph in paragraphs:
        for sentence in paragraph:
            words = sentence.split()
            voice = speak(sentence)
            if voice is None:
                voice = _quiet(len(words) / WORDS_PER_SEC)
            seconds = len(voice) / RATE
            step = seconds / len(words)
            segments.append(
                TranscriptSegment(
                    start=round(t, 2),
                    end=round(t + seconds, 2),
                    text=sentence,
                    words_json=[
                        {
                            "w": w,
                            "s": round(t + i * step, 2),
                            "e": round(t + (i + 1) * step, 2),
                            "p": 0.95,
                        }
                        for i, w in enumerate(words)
                    ],
                )
            )
            chunks += [voice, _quiet(0.4)]
            t += seconds + 0.4
        chunks.append(_quiet(3.0))
        t += 3.0
    return segments, np.concatenate(chunks)


def _quiet(seconds: float) -> np.ndarray:
    return np.zeros(int(seconds * RATE), dtype=np.int16)


def _say(sentence: str) -> np.ndarray | None:
    """The sentence in macOS's system voice, or None where `say` doesn't exist."""
    if not shutil.which("say"):
        return None
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "sentence.wav"
        subprocess.run(
            ["say", "-o", str(path), f"--data-format=LEI16@{RATE}", sentence], check=True
        )
        with av.open(str(path)) as wav:
            return np.concatenate([f.to_ndarray().reshape(-1) for f in wav.decode(audio=0)])


def _encode(path: Path, samples: np.ndarray) -> None:
    """Mono 16-bit samples as Opus in WebM, like a browser recording."""
    path.parent.mkdir(parents=True, exist_ok=True)
    size = RATE // 50  # 20 ms frames
    with av.open(str(path), "w", format="webm") as out:
        stream = out.add_stream("libopus", rate=RATE, layout="mono")
        for start in range(0, len(samples), size):
            chunk = samples[start : start + size]
            chunk = np.pad(chunk, (0, size - len(chunk)))
            frame = av.AudioFrame.from_ndarray(chunk.reshape(1, -1), format="s16", layout="mono")
            frame.sample_rate = RATE
            frame.pts = start
            for packet in stream.encode(frame):
                out.mux(packet)
        for packet in stream.encode(None):
            out.mux(packet)


if __name__ == "__main__":
    record() if sys.argv[1] == "record" else main(Path(sys.argv[1]))
