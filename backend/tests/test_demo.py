from app.demo import RATE, recording_for
from app.demo_content import CONTENT
from app.models import Recording, RecordingStatus


def test_demo_transcripts_keep_their_paragraphs():
    for content in CONTENT.values():
        if "transcript" not in content:
            continue
        # silence instead of `say`, so the test is quick and runs anywhere
        segments, samples = recording_for(content["transcript"], speak=lambda _: None)
        recording = Recording(status=RecordingStatus.done, segments=segments)
        assert recording.transcript == "\n\n".join(" ".join(p) for p in content["transcript"])
        assert len(samples) / RATE > segments[-1].end
