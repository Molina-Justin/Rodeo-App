from datetime import datetime

from fastapi.testclient import TestClient

from app import transcription
from app.db import Session
from app.main import app
from app.models import Attempt, AttemptStatus, Difficulty, Problem, Recording, RecordingStatus

client = TestClient(app)

SEGMENTS = [
    {
        "start": 0.0,
        "end": 2.0,
        "text": " Um, so we need",
        "words": [{"w": " Um,", "s": 0.0, "e": 0.4, "p": 0.9}],
    },
    {"start": 2.1, "end": 4.0, "text": " a hash map.", "words": []},
    {
        "start": 7.5,
        "end": 9.0,
        "text": " Okay, that works.",
        "words": [],
    },  # 3.5s pause: new paragraph
]


def make_recording(status=RecordingStatus.queued) -> int:
    with Session() as session:
        problem = Problem(slug="two-sum", title="Two Sum", url="", difficulty=Difficulty.easy)
        attempt = Attempt(
            problem=problem, status=AttemptStatus.logged, started_at=datetime(2026, 10, 1)
        )
        recording = Recording(attempt=attempt, path="1-x.webm", mime="audio/webm", status=status)
        session.add(recording)
        session.commit()
        return recording.id


def get(recording_id) -> Recording:
    with Session() as session:
        recording = session.get(Recording, recording_id)
        _ = recording.segments, recording.transcript  # load before the session closes
        return recording


def test_worker_stores_segments_with_word_timings(monkeypatch):
    monkeypatch.setattr(transcription, "transcribe", lambda path: (SEGMENTS, 9.2))
    recording_id = make_recording()

    assert transcription.process_next() is True
    assert transcription.process_next() is False  # queue drained

    recording = get(recording_id)
    assert recording.status is RecordingStatus.done
    assert recording.duration_sec == 9.2
    assert recording.segments[0].words_json == [{"w": " Um,", "s": 0.0, "e": 0.4, "p": 0.9}]
    assert recording.transcript == "Um, so we need a hash map.\n\nOkay, that works."


def test_failure_is_recorded_and_can_be_retried(monkeypatch):
    def broken(path):
        raise RuntimeError("model missing")

    monkeypatch.setattr(transcription, "transcribe", broken)
    recording_id = make_recording()
    transcription.process_next()
    failed = get(recording_id)
    assert (failed.status, failed.error, failed.transcript) == (
        RecordingStatus.failed,
        "model missing",
        None,
    )

    response = client.post(f"/api/recordings/{recording_id}/retry")
    assert response.json()["status"] == "queued"
    assert client.post(f"/api/recordings/{recording_id}/retry").status_code == 409

    monkeypatch.setattr(transcription, "transcribe", lambda path: (SEGMENTS, 9.2))
    transcription.process_next()
    assert get(recording_id).status is RecordingStatus.done


def test_interrupted_jobs_are_requeued_on_start(monkeypatch):
    monkeypatch.setattr(
        transcription.threading, "Thread", lambda **_: type("T", (), {"start": lambda self: None})()
    )
    recording_id = make_recording(status=RecordingStatus.processing)
    transcription.start_worker()
    assert get(recording_id).status is RecordingStatus.queued


def test_attempt_api_shows_transcript_not_timings(monkeypatch):
    monkeypatch.setattr(transcription, "transcribe", lambda path: (SEGMENTS, 9.2))
    make_recording()
    transcription.process_next()
    [attempt] = client.get("/api/problems/1/attempts").json()
    [recording] = attempt["recordings"]
    assert recording["transcript"].startswith("Um, so we need")
    assert "words" not in recording and "segments" not in recording
