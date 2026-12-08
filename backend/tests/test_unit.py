"""Unit tests that run without a server, database or GPU (used by CI).

The end-to-end check against a running server is test_production_readiness.py
(run it by hand: python tests/test_production_readiness.py).
"""
import asyncio
import io
import os
import sys
import types

import numpy as np
import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
AI_ENGINE_DIR = os.path.abspath(os.path.join(BACKEND_DIR, "..", "ai_engine"))
for p in (BACKEND_DIR, AI_ENGINE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)


# ─── Security helpers ────────────────────────────────────────────────

def test_password_hash_roundtrip():
    from app.core.security import hash_password, verify_password
    h = hash_password("correct horse battery")
    assert verify_password("correct horse battery", h)
    assert not verify_password("wrong", h)


def test_token_roundtrip_and_tamper():
    from app.core.security import create_access_token, decode_token
    token = create_access_token({"sub": "alice", "role": "viewer"})
    assert decode_token(token)["sub"] == "alice"
    assert decode_token(token[:-2] + ("AA" if token[-2:] != "AA" else "BB")) is None


def test_known_public_secret_is_not_used():
    from app.core.config import settings, _PUBLICLY_KNOWN_SECRETS
    assert settings.JWT_SECRET not in _PUBLICLY_KNOWN_SECRETS
    assert len(settings.JWT_SECRET) >= 32


def test_upload_size_limit(tmp_path):
    from fastapi import HTTPException, UploadFile
    from app.core.uploads import save_upload_with_limit

    dest = tmp_path / "big.mp4"
    upload = UploadFile(file=io.BytesIO(b"x" * (2 * 1024 * 1024 + 10)), filename="big.mp4")
    with pytest.raises(HTTPException) as err:
        asyncio.run(save_upload_with_limit(upload, str(dest), max_mb=2))
    assert err.value.status_code == 413
    assert not dest.exists()  # partial file removed

    small = UploadFile(file=io.BytesIO(b"y" * 1000), filename="small.mp4")
    assert asyncio.run(save_upload_with_limit(small, str(tmp_path / "small.mp4"), max_mb=2)) == 1000


# ─── Evidence clips ──────────────────────────────────────────────────

def test_clip_collector_records_after_the_alert():
    from app.core.clips import ClipCollector

    async def run():
        pre = [np.zeros((8, 8, 3), np.uint8)] * 75
        clip = ClipCollector(pre, fps=15.0, post_seconds=4)
        assert clip.expected_seconds == 9.0
        for _ in range(59):
            clip.add(np.zeros((8, 8, 3), np.uint8))
        assert not clip.done.is_set()
        clip.add(np.zeros((8, 8, 3), np.uint8))
        assert clip.done.is_set()
        clip.add(np.zeros((8, 8, 3), np.uint8))  # ignored once complete
        return len(clip.frames)

    assert asyncio.run(run()) == 135


def test_write_clip_produces_a_video(tmp_path):
    import cv2
    from app.core.clips import write_clip

    frames = [np.full((120, 160, 3), i * 8, np.uint8) for i in range(20)]
    path = str(tmp_path / "clip.mp4")
    codec = write_clip(frames, path, fps=10)
    assert codec in ("h264", "mp4v")
    cap = cv2.VideoCapture(path)
    assert int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) == 20


# ─── Fight detector (no YOLO / GPU needed) ───────────────────────────

torch = pytest.importorskip("torch")


def _person(cx, cy, h=0.4):
    """17 COCO keypoints (pixels on a 1000x1000 frame) with shoulders/hips around (cx, cy)."""
    kp = np.zeros((17, 3), np.float32)
    for idx, (dx, dy) in {5: (-30, -100), 6: (30, -100), 11: (-30, 100), 12: (30, 100)}.items():
        kp[idx] = (cx + dx, cy + dy, 0.9)
    box = np.array([cx - 60, cy - h * 500, cx + 60, cy + h * 500], np.float32)
    return box, kp


class _FakeYolo:
    """Returns the scripted people for each frame, shaped like an Ultralytics result."""

    def __init__(self, script):
        self.script = script
        self.i = 0

    def track(self, frame, **kwargs):
        people = self.script[min(self.i, len(self.script) - 1)]
        self.i += 1
        ids = sorted(people)
        boxes = np.array([people[i][0] for i in ids], np.float32).reshape(-1, 4)
        kps = np.array([people[i][1] for i in ids], np.float32).reshape(-1, 17, 3)
        res = types.SimpleNamespace(
            boxes=types.SimpleNamespace(
                xyxy=torch.tensor(boxes),
                id=torch.tensor(ids, dtype=torch.int32) if ids else None,
                conf=torch.ones(len(ids)),
            ),
            keypoints=types.SimpleNamespace(data=torch.tensor(kps)),
        )
        return [res]


def _engine(script, model):
    from detector import FightDetectionEngine
    eng = FightDetectionEngine.__new__(FightDetectionEngine)
    eng.camera_id = "test"
    eng.conf_threshold = 0.5
    eng.api_url = ""
    eng.api_key = ""
    eng.model_name = "fake"
    eng.model_path = "fake.pt"
    eng.is_pytorch = True
    eng.is_bigru_gpu = True
    eng.sequence_length = 64
    eng.num_features = 9
    eng.device = torch.device("cpu")
    eng.fight_model = model
    eng.yolo = _FakeYolo(script)
    from collections import deque
    eng.pair_states = {}
    eng.smoothing_window = 7
    eng.frame_index = 0
    eng.active_alerts = {}
    eng.frame_times_ms = deque(maxlen=120)
    eng._last_results = None
    return eng


class _RecordingModel(torch.nn.Module):
    def __init__(self, prob):
        super().__init__()
        self.prob = prob
        self.inputs = []

    def forward(self, x):
        self.inputs.append(x.clone())
        return torch.full((x.shape[0], 1), self.prob)


def test_torso_centroid_uses_shoulders_and_hips():
    from detector import FightDetectionEngine
    _, kp = _person(500, 400)
    kp_norm = kp / np.array([1000, 1000, 1.0])
    c = FightDetectionEngine._torso_centroid(kp_norm)
    assert np.allclose(c, [0.5, 0.4])
    kp_norm[:, 2] = 0.1  # nothing visible
    assert FightDetectionEngine._torso_centroid(kp_norm) is None


def test_prediction_every_32_frames_with_full_windows():
    frames = [{1: _person(400 + t, 500), 2: _person(560 - t, 500)} for t in range(200)]
    model = _RecordingModel(0.9)
    eng = _engine(frames, model)
    events_at = []
    for t in range(200):
        if eng.process_frame(np.zeros((1000, 1000, 3), np.uint8)):
            events_at.append(t + 1)
    # first window after 64 shared frames, then one every 32 frames
    assert events_at == [64, 96, 128, 160, 192]
    x = model.inputs[0][0].numpy()
    assert x.shape == (64, 9)
    assert np.allclose(x[1:, 0], 0.001, atol=1e-6)  # person A moves 1 px of 1000 per frame (0-1 coords)
    assert np.allclose(x[:, 6], (160 - 2 * np.arange(64)) / 1000, atol=1e-6)  # pair distance, 0-1 coords


def test_frames_without_both_people_are_skipped():
    frames = []
    for t in range(150):
        people = {1: _person(400, 500), 2: _person(520, 500)}
        if t % 2:  # person 2 missing on odd frames
            people.pop(2)
        frames.append(people)
    model = _RecordingModel(0.9)
    eng = _engine(frames, model)
    for _ in range(150):
        eng.process_frame(np.zeros((1000, 1000, 3), np.uint8))
    # 75 shared frames -> exactly one full window
    assert len(model.inputs) == 1


def test_low_scores_do_not_alert_and_reset_clears_state():
    frames = [{1: _person(400, 500), 2: _person(520, 500)} for _ in range(100)]
    eng = _engine(frames, _RecordingModel(0.2))
    assert not any(eng.process_frame(np.zeros((1000, 1000, 3), np.uint8)) for _ in range(100))
    assert eng.pair_states
    eng.reset_state()
    assert not eng.pair_states and not eng.active_alerts and eng.frame_index == 0


def test_people_far_apart_are_not_paired():
    frames = [{1: _person(100, 500, h=0.1), 2: _person(900, 500, h=0.1)} for _ in range(100)]
    model = _RecordingModel(0.9)
    eng = _engine(frames, model)
    for _ in range(100):
        eng.process_frame(np.zeros((1000, 1000, 3), np.uint8))
    assert not model.inputs
