"""Copy your problems into a scratch data dir and fill it with made-up attempts.

A dozen classics (`app.demo_content`) also get real code, notes and a think-aloud recording,
read aloud by macOS's `say` (silence elsewhere).

RODEO_DATA_DIR=/tmp/rodeo-demo uv run python -m app.demo ../data/rodeo.db
"""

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
from sqlalchemy import delete, select

from app.audio import AUDIO_DIR
from app.config import DB_PATH
from app.db import Session
from app.demo_content import CONTENT
from app.models import (
    Attempt,
    AttemptStatus,
    Confidence,
    Outcome,
    Problem,
    Recording,
    RecordingStatus,
    TranscriptSegment,
    Trip,
)
from app.scoring import TARGET_MINUTES, attempt_score

DAYS = 180
WORDS_PER_SEC = 2.6
RATE = 24_000  # say's output and a rate Opus takes as is


def main(source: Path) -> None:
    if source.resolve() == DB_PATH.resolve():
        sys.exit("Set RODEO_DATA_DIR to a scratch folder: the demo replaces every attempt in it.")
    with sqlite3.connect(source) as src, sqlite3.connect(DB_PATH) as dst:
        src.backup(dst)

    rng = random.Random(7)
    now = datetime.now(UTC)
    with Session() as session:
        session.execute(delete(Attempt))
        shutil.rmtree(AUDIO_DIR, ignore_errors=True)
        pool = list(
            session.scalars(
                select(Problem).where(Problem.paid_only.is_(False), Problem.leetcode_id <= 400)
            )
        )
        rng.shuffle(pool)
        classics = [p for p in pool if p.slug in CONTENT]
        for day in range(DAYS, -1, -1):
            if rng.random() < 0.35:
                continue
            skill = 1 - day / DAYS  # 0 at the start, 1 today
            for _ in range(rng.randint(1, 3)):
                # the classics get a quarter of the practice, so their content shows up
                problem = rng.choice(
                    classics if rng.random() < 0.25 else pool[: 30 + int(skill * 120)]
                )
                outcome = rng.choices(list(Outcome), [0.2 + skill, 0.35, 0.25, 0.5 - 0.4 * skill])[
                    0
                ]
                alone = outcome == Outcome.alone
                confidence = rng.choices(
                    list(Confidence), [0.6, 0.3, 0.1] if alone else [0.1, 0.4, 0.5]
                )[0]
                tripped = rng.sample(list(Trip), rng.choice([0, 1] if alone else [0, 1, 1, 2]))
                target = TARGET_MINUTES[problem.difficulty] * 60
                duration = int(target * rng.uniform(0.5, 2.2 - skill))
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
        session.commit()
        _flesh_out(session, rng)
        print(f"Logged {session.query(Attempt).count()} made-up attempts in {DB_PATH}")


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
                segments, samples = recording_for(content["transcript"])
                name = f"{latest.id}-demo.webm"
                _encode(AUDIO_DIR / name, samples)
                latest.recordings.append(
                    Recording(
                        path=name,
                        mime="audio/webm",
                        duration_sec=round(len(samples) / RATE, 1),
                        status=RecordingStatus.done,
                        segments=segments,
                    )
                )
    session.commit()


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
    main(Path(sys.argv[1]))
