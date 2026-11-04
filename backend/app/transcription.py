import logging
import threading

from sqlalchemy import select, update

from app import audio
from app.config import DATA_DIR, WHISPER_MODEL
from app.db import Session
from app.models import Recording, RecordingStatus, TranscriptSegment

log = logging.getLogger(__name__)

# Whisper drops fillers unless the prompt shows them; the export needs them to read speech patterns.
FILLER_PROMPT = "Umm, let me think, uh, so... like, I mean, hmm, okay."
IDLE_POLL_SEC = 30

_wake = threading.Event()
# held for a whole job, so a restore waits for a transcription to land before swapping the database
JOB_LOCK = threading.Lock()
_model = None


def notify() -> None:
    """Wake the worker now instead of at its next poll."""
    _wake.set()


def _whisper():
    global _model
    if _model is None:
        from faster_whisper import WhisperModel  # heavy import, only when there's work

        log.info("Loading Whisper model %s (first run downloads it)", WHISPER_MODEL)
        _model = WhisperModel(
            WHISPER_MODEL, device="cpu", compute_type="int8", download_root=str(DATA_DIR / "models")
        )
    return _model


def transcribe(path) -> tuple[list[dict], float]:
    """Return segments with word timings, and the audio duration in seconds."""
    samples = audio.decode_for_whisper(path)
    segments, info = _whisper().transcribe(
        samples, word_timestamps=True, initial_prompt=FILLER_PROMPT
    )
    result = [
        {
            "start": s.start,
            "end": s.end,
            "text": s.text,
            "words": [
                {"w": w.word, "s": w.start, "e": w.end, "p": round(w.probability, 3)}
                for w in s.words or []
            ],
        }
        for s in segments  # a generator: decoding happens while iterating
    ]
    return result, info.duration


def process_next() -> bool:
    """Transcribe the oldest queued recording. Returns False when there was nothing to do."""
    with JOB_LOCK, Session() as session:
        recording = session.scalar(
            select(Recording)
            .where(Recording.status == RecordingStatus.queued)
            .order_by(Recording.id)
        )
        if not recording:
            return False
        recording.status = RecordingStatus.processing
        session.commit()

        try:
            segments, duration = transcribe(audio.AUDIO_DIR / recording.path)
        except Exception as error:
            log.exception("Transcription failed for recording %s", recording.id)
            recording.status = RecordingStatus.failed
            recording.error = str(error) or type(error).__name__
            session.commit()
            return True

        recording.segments = [
            TranscriptSegment(start=s["start"], end=s["end"], text=s["text"], words_json=s["words"])
            for s in segments
        ]
        recording.duration_sec = recording.duration_sec or round(duration, 2)
        recording.status = RecordingStatus.done
        recording.error = None
        session.commit()
        return True


def _run() -> None:
    while True:
        try:
            while process_next():
                pass
        except Exception:  # never let the worker die; the next wake retries
            log.exception("Transcription worker error")
        _wake.wait(IDLE_POLL_SEC)
        _wake.clear()


def requeue_interrupted() -> None:
    """Recordings left mid-transcription by a restart or a restore go back in the queue."""
    with Session() as session:
        session.execute(
            update(Recording)
            .where(Recording.status == RecordingStatus.processing)
            .values(status=RecordingStatus.queued)
        )
        session.commit()


def start_worker() -> None:
    """Requeue anything interrupted by a restart, then transcribe in the background."""
    requeue_interrupted()
    threading.Thread(target=_run, name="transcription", daemon=True).start()
