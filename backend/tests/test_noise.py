from __future__ import annotations

import numpy as np

from app.audio.noise import is_noisy

RATE = 16000


def _take(noise: float) -> np.ndarray:
    """Tres segundos de "voz" con medio segundo de pausa cada uno, más ruido."""
    t = np.arange(3 * RATE) / RATE
    voice = 0.2 * np.sin(2 * np.pi * 180 * t) * ((t % 1) < 0.5)
    return voice + noise * np.random.default_rng(1).standard_normal(len(t))


def test_flags_loud_background_but_not_a_quiet_room():
    assert is_noisy(_take(noise=0.02), RATE, voiced_seconds=1.5)
    assert not is_noisy(_take(noise=0.0005), RATE, voiced_seconds=1.5)


def test_a_sustained_sound_has_no_pauses_to_judge():
    hum = 0.2 * np.sin(2 * np.pi * 180 * np.arange(3 * RATE) / RATE)
    assert not is_noisy(hum, RATE, voiced_seconds=2.9)


def test_analyze_reports_noise(client, sine_wav_bytes):
    body = client.post("/api/v1/analyze", files={"file": ("t.wav", sine_wav_bytes, "audio/wav")}).json()
    assert body["noisy"] is False
