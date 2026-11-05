import logging
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import FileResponse
from sqlalchemy import delete, select

from app import audio, transcription
from app.db import DbSession
from app.models import Attempt, AttemptStatus, PlanItem, Problem, Recording, RecordingStatus
from app.schemas import AttemptLog, AttemptOut, AttemptStart, AttemptUpdate, RecordingOut
from app.scoring import attempt_score

router = APIRouter(prefix="/api")
log = logging.getLogger(__name__)


def _out(attempt: Attempt) -> AttemptOut:
    return AttemptOut.model_validate(attempt)


def _get(session, attempt_id: int) -> Attempt:
    attempt = session.get(Attempt, attempt_id)
    if not attempt:
        raise HTTPException(404, "Attempt not found")
    return attempt


def _apply(attempt: Attempt, fields: dict) -> None:
    for name, value in fields.items():
        setattr(attempt, name, value)
    attempt.ended_at = attempt.started_at + timedelta(seconds=attempt.duration_sec)
    attempt.score = attempt_score(attempt.problem.difficulty, attempt.outcome, attempt.duration_sec)


def _in_progress(session) -> Attempt | None:
    return session.scalar(select(Attempt).where(Attempt.status == AttemptStatus.in_progress))


@router.get("/attempts/current")
def current_attempt(session: DbSession) -> AttemptOut | None:
    attempt = _in_progress(session)
    return _out(attempt) if attempt else None


@router.post("/attempts", status_code=201)
def start_attempt(body: AttemptStart, session: DbSession) -> AttemptOut:
    if not session.get(Problem, body.problem_id):
        raise HTTPException(404, "Problem not found")
    if running := _in_progress(session):
        raise HTTPException(
            409, f"Finish or discard your attempt on {running.problem.title} first."
        )
    attempt = Attempt(
        problem_id=body.problem_id,
        status=AttemptStatus.in_progress,
        started_at=datetime.now(UTC),
    )
    session.add(attempt)
    session.commit()
    return _out(attempt)


@router.post("/attempts/{attempt_id}/log")
def log_attempt(attempt_id: int, body: AttemptLog, session: DbSession) -> AttemptOut:
    attempt = _get(session, attempt_id)
    if attempt.status != AttemptStatus.in_progress:
        raise HTTPException(409, "This attempt is already logged.")
    _apply(attempt, {**body.model_dump(exclude_none=True), "status": AttemptStatus.logged})
    _attach_recordings(attempt)
    # done with it whatever the outcome; one not solved cleanly comes back as a review
    session.execute(delete(PlanItem).where(PlanItem.problem_id == attempt.problem_id))
    session.commit()
    transcription.notify()
    return _out(attempt)


def _attach_recordings(attempt: Attempt) -> None:
    """Each audio session uploaded during the attempt becomes a queued recording."""
    for path in audio.session_files(attempt.id):
        try:
            duration = audio.remux(path)
        except Exception:  # a damaged upload is still worth keeping and trying to play
            log.exception("Couldn't remux %s", path.name)
            duration = None
        mime = next(m for m, ext in audio.FORMATS.items() if path.suffix == f".{ext}")
        attempt.recordings.append(
            Recording(
                path=path.name, mime=mime, duration_sec=duration, status=RecordingStatus.queued
            )
        )


@router.patch("/attempts/{attempt_id}")
def update_attempt(attempt_id: int, body: AttemptUpdate, session: DbSession) -> AttemptOut:
    attempt = _get(session, attempt_id)
    if attempt.status != AttemptStatus.logged:
        raise HTTPException(409, "Log this attempt before editing it.")
    _apply(attempt, body.model_dump(exclude_unset=True))
    session.commit()
    return _out(attempt)


@router.delete("/attempts/{attempt_id}", status_code=204)
def delete_attempt(attempt_id: int, session: DbSession) -> Response:
    session.delete(_get(session, attempt_id))
    session.commit()
    # recordings and unlogged sessions share the attempt-id prefix
    for path in audio.session_files(attempt_id):
        path.unlink(missing_ok=True)
    return Response(status_code=204)


@router.post("/attempts/{attempt_id}/audio", status_code=204)
async def upload_audio(
    attempt_id: int,
    session_id: str,
    seq: int,
    mime: str,
    request: Request,
    session: DbSession,
    offset: int | None = None,
) -> Response:
    """Append one MediaRecorder chunk; uploading every few seconds means a refresh loses little."""
    attempt = _get(session, attempt_id)
    if attempt.status != AttemptStatus.in_progress:
        raise HTTPException(409, "This attempt is already logged.")
    if not audio.SESSION.match(session_id) or seq < 0:
        raise HTTPException(422, "Invalid recording session.")
    if audio.base_mime(mime) not in audio.FORMATS:
        raise HTTPException(415, f"Unsupported audio type {mime}.")
    declared = request.headers.get("content-length", "0")
    if declared.isdigit() and int(declared) > audio.MAX_CHUNK_BYTES:  # before reading it all
        raise HTTPException(413, "Audio chunk is too large.")
    data = await request.body()
    if len(data) > audio.MAX_CHUNK_BYTES:
        raise HTTPException(413, "Audio chunk is too large.")
    try:
        audio.append_chunk(audio.session_path(attempt_id, session_id, mime), seq, data, offset)
    except audio.MissingChunk as error:
        raise HTTPException(409, "An earlier audio chunk is missing.") from error
    return Response(status_code=204)


@router.post("/recordings/{recording_id}/retry")
def retry_transcription(recording_id: int, session: DbSession) -> RecordingOut:
    recording = session.get(Recording, recording_id)
    if not recording:
        raise HTTPException(404, "Recording not found")
    if recording.status != RecordingStatus.failed:
        raise HTTPException(409, "Only a failed transcription can be retried.")
    recording.status = RecordingStatus.queued
    recording.error = None
    session.commit()
    transcription.notify()
    return RecordingOut.model_validate(recording)


@router.get("/recordings/{recording_id}/audio")
def recording_audio(recording_id: int, session: DbSession) -> FileResponse:
    recording = session.get(Recording, recording_id)
    path = audio.AUDIO_DIR / recording.path if recording else None
    if not path or not path.exists():
        raise HTTPException(404, "Recording not found")
    return FileResponse(path, media_type=recording.mime)


@router.get("/problems/{problem_id}/attempts")
def list_attempts(problem_id: int, session: DbSession) -> list[AttemptOut]:
    if not session.get(Problem, problem_id):
        raise HTTPException(404, "Problem not found")
    attempts = session.scalars(
        select(Attempt)
        .where(Attempt.problem_id == problem_id, Attempt.status == AttemptStatus.logged)
        .order_by(Attempt.started_at.desc())
    )
    return [_out(a) for a in attempts]
