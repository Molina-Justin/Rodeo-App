import re
from pathlib import Path

import av
import numpy as np

from app.config import DATA_DIR

AUDIO_DIR = DATA_DIR / "audio"
# what browsers' MediaRecorder produces -> file extension / muxer name
FORMATS = {"audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg"}
SESSION = re.compile(r"^[A-Za-z0-9-]{8,64}$")
MAX_CHUNK_BYTES = 20 * 1024 * 1024


def base_mime(mime: str) -> str:
    """'audio/webm;codecs=opus' -> 'audio/webm'"""
    return mime.split(";")[0].strip().lower()


def session_path(attempt_id: int, session: str, mime: str) -> Path:
    return AUDIO_DIR / f"{attempt_id}-{session}.{FORMATS[base_mime(mime)]}"


class MissingChunk(Exception):
    pass


def append_chunk(path: Path, seq: int, data: bytes, offset: int | None = None) -> None:
    """Chunks arrive in order; chunk 0 starts the file (and replaces a half-written retry).
    `offset` is where this chunk belongs: a retry overwrites its first try, a gap is refused."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if seq and offset is not None and (path.stat().st_size if path.exists() else 0) < offset:
        raise MissingChunk
    with path.open("wb" if seq == 0 else "ab") as file:
        if seq and offset is not None:
            file.truncate(offset)
        file.write(data)


def session_files(attempt_id: int) -> list[Path]:
    return sorted(AUDIO_DIR.glob(f"{attempt_id}-*"))


def remux(path: Path) -> float | None:
    """Rewrite the file with a proper index so browsers can seek, and return its duration.

    MediaRecorder output has no duration or cues, which breaks the audio scrubber.
    """
    tmp = path.with_name(f"{path.stem}.remux{path.suffix}")
    end = 0.0
    with av.open(str(path)) as source:
        audio = source.streams.audio[0]
        with av.open(str(tmp), "w", format=path.suffix.lstrip(".")) as target:
            stream = target.add_stream_from_template(audio)
            for packet in source.demux(audio):
                if packet.dts is None:  # flush packet
                    continue
                if packet.pts is not None and packet.time_base:
                    end = max(end, float((packet.pts + (packet.duration or 0)) * packet.time_base))
                packet.stream = stream
                target.mux(packet)
    tmp.replace(path)
    return round(end, 2) or None


def decode_for_whisper(path: Path) -> np.ndarray:
    """16 kHz mono float32 samples, the input Whisper expects.

    Decoded here rather than by faster-whisper, whose own loader calls an av.open() option
    PyAV 19 removed.
    """
    resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
    chunks = []
    with av.open(str(path)) as container:
        for frame in container.decode(audio=0):
            chunks += [out.to_ndarray() for out in resampler.resample(frame)]
        chunks += [out.to_ndarray() for out in resampler.resample(None)]
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks, axis=1).flatten().astype(np.float32) / 32768.0
