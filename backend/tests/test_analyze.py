from __future__ import annotations

import numpy as np
import pytest

from acoustic_features import FEATURE_NAMES

from conftest import SAMPLE_RATE, _wav_bytes


def test_analyze_returns_score_in_range(client, sine_wav_bytes):
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("tone.wav", sine_wav_bytes, "audio/wav")},
    )
    assert response.status_code == 200
    body = response.json()
    assert 0 <= body["score"] <= 100
    assert 0 <= body["confidence"] <= 1
    assert set(body["features"].keys()) == set(FEATURE_NAMES)
    assert body["feedback"]["tone"] == "supportive"
    assert body["feedback"]["suggestions"]
    assert body["meta"]["duration_seconds"] > 0


def test_analyze_rejects_empty_file(client):
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("empty.wav", b"", "audio/wav")},
    )
    assert response.status_code == 400


def test_analyze_rejects_silence(client, silence_wav_bytes):
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("silence.wav", silence_wav_bytes, "audio/wav")},
    )
    assert response.status_code == 422


def test_analyze_rejects_register_switch(client, register_switch_wav_bytes):
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("switch.wav", register_switch_wav_bytes, "audio/wav")},
    )
    assert response.status_code == 422
    assert "tono" in response.json()["detail"].lower()


def test_analyze_rejects_oversized_file(client, monkeypatch):
    monkeypatch.setattr("app.audio.decode.MAX_UPLOAD_BYTES", 100)
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("big.wav", b"x" * 200, "audio/wav")},
    )
    assert response.status_code == 400
    assert "grande" in response.json()["detail"].lower()


def test_analyze_rejects_overlong_duration(client, sine_wav_bytes, monkeypatch):
    monkeypatch.setattr("app.audio.decode.MAX_DURATION_SECONDS", 1.0)
    response = client.post(
        "/api/v1/analyze",
        files={"file": ("tone.wav", sine_wav_bytes, "audio/wav")},
    )
    assert response.status_code == 400
    assert "dura" in response.json()["detail"].lower()


def test_analyze_returns_a_range_around_the_score(client, sine_wav_bytes):
    body = client.post("/api/v1/analyze", files={"file": ("t.wav", sine_wav_bytes, "audio/wav")}).json()
    assert 0 <= body["score_low"] < body["score"] < body["score_high"] <= 100


def test_score_range_is_wider_for_middling_voices():
    from app.scoring.predictor import score_range

    widths = {p: high - low for p in (0.0, 0.05, 0.5, 0.95, 1.0) for low, high in [score_range(p)]}
    assert widths[0.5] > 2 * widths[0.05]
    assert widths[0.05] == pytest.approx(widths[0.95])
    assert widths[0.0] < 1 and widths[1.0] < 1


def test_analyze_asks_for_more_voice_when_the_take_is_short(client):
    t = np.linspace(0, 1.2, int(SAMPLE_RATE * 1.2), endpoint=False)
    short = _wav_bytes(0.5 * np.sin(2 * np.pi * 150 * t))
    response = client.post("/api/v1/analyze", files={"file": ("t.wav", short, "audio/wav")})
    assert response.status_code == 422
    assert "Lee la frase completa" in response.json()["detail"]
