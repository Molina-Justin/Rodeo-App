import av
from fastapi.testclient import TestClient

from app import audio
from app.db import Session
from app.main import app
from app.models import Difficulty, Problem

client = TestClient(app)
ANSWERS = {"duration_sec": 600, "outcome": "alone", "confidence": "yes", "tripped": []}


def make_webm(seconds: float) -> bytes:
    """Silent opus webm, the same container a browser's MediaRecorder produces."""
    path = audio.AUDIO_DIR / "fixture.webm"
    path.parent.mkdir(parents=True, exist_ok=True)
    with av.open(str(path), "w", format="webm") as out:
        stream = out.add_stream("libopus", rate=48000, layout="mono")
        for i in range(int(seconds * 50)):  # 20ms frames
            frame = av.AudioFrame(format="s16", layout="mono", samples=960)
            frame.sample_rate = 48000
            frame.pts = i * 960
            for plane in frame.planes:
                plane.update(bytes(plane.buffer_size))
            out.mux(stream.encode(frame))
        out.mux(stream.encode(None))
    data = path.read_bytes()
    path.unlink()
    return data


def start() -> int:
    with Session() as session:
        session.add(Problem(slug="two-sum", title="Two Sum", url="", difficulty=Difficulty.easy))
        session.commit()
    return client.post("/api/attempts", json={"problem_id": 1}).json()["id"]


def upload(attempt_id, data, seq, session_id="session-aaaa", mime="audio/webm;codecs=opus"):
    params = {"session_id": session_id, "seq": seq, "mime": mime}
    return client.post(f"/api/attempts/{attempt_id}/audio", params=params, content=data)


def test_chunks_become_a_seekable_recording_on_log():
    attempt_id = start()
    data = make_webm(3)
    half = len(data) // 2
    assert upload(attempt_id, data[:half], 0).status_code == 204
    assert upload(attempt_id, data[half:], 1).status_code == 204

    logged = client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS).json()
    [recording] = logged["recordings"]
    assert recording["status"] == "queued"
    assert recording["mime"] == "audio/webm"
    assert 2.9 <= recording["duration_sec"] <= 3.1

    response = client.get(f"/api/recordings/{recording['id']}/audio")
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/webm"
    path = audio.AUDIO_DIR / "fixture-check.webm"
    path.write_bytes(response.content)
    with av.open(str(path)) as container:
        assert container.duration  # remuxed file carries a duration browsers can seek with
    path.unlink()


def test_each_session_is_its_own_recording():
    attempt_id = start()
    upload(attempt_id, make_webm(1), 0, session_id="session-one1")
    upload(attempt_id, make_webm(1), 0, session_id="session-two2")
    logged = client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS).json()
    assert len(logged["recordings"]) == 2


def test_upload_rejects_bad_input():
    attempt_id = start()
    assert upload(attempt_id, b"x", 0, session_id="../../etc").status_code == 422
    assert upload(attempt_id, b"x", 0, mime="video/mp4").status_code == 415
    assert upload(attempt_id, b"x", -1).status_code == 422
    client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS)
    assert upload(attempt_id, b"x", 0).status_code == 409


def test_delete_removes_audio_files():
    attempt_id = start()
    upload(attempt_id, make_webm(1), 0)
    client.post(f"/api/attempts/{attempt_id}/log", json=ANSWERS)
    assert audio.session_files(attempt_id)
    assert client.delete(f"/api/attempts/{attempt_id}").status_code == 204
    assert not audio.session_files(attempt_id)


def test_discarding_an_attempt_removes_unlogged_audio():
    attempt_id = start()
    upload(attempt_id, make_webm(1), 0)
    client.delete(f"/api/attempts/{attempt_id}")
    assert not audio.session_files(attempt_id)


def test_missing_recording_is_404():
    assert client.get("/api/recordings/999/audio").status_code == 404


def test_decode_for_whisper_is_16k_mono():
    path = audio.AUDIO_DIR / "decode.webm"
    path.write_bytes(make_webm(2))
    samples = audio.decode_for_whisper(path)
    assert samples.dtype.name == "float32"
    assert 31_000 <= len(samples) <= 33_000  # ~2s at 16 kHz


def test_a_retried_chunk_replaces_its_first_try_and_a_gap_is_refused():
    attempt_id = start()
    path = audio.session_path(attempt_id, "session-aaaa", "audio/webm")

    def send(data, seq, offset):
        params = {"session_id": "session-aaaa", "seq": seq, "mime": "audio/webm", "offset": offset}
        return client.post(
            f"/api/attempts/{attempt_id}/audio", params=params, content=data
        ).status_code

    assert send(b"aa", 0, 0) == 204
    assert send(b"bb", 1, 2) == 204
    assert send(b"bb", 1, 2) == 204  # the retry of a chunk that had landed
    assert path.read_bytes() == b"aabb"
    assert send(b"dd", 3, 6) == 409  # chunk 2 never arrived
    assert path.read_bytes() == b"aabb"
