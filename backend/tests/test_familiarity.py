from __future__ import annotations

from dataclasses import replace

from acoustic_features import FEATURE_NAMES, AcousticFeatures

from app.scoring.familiarity import LIMITS, unfamiliar_groups

TYPICAL = AcousticFeatures(
    f0_mean_hz=165, f0_std_hz=25, f0_range_semitones=15,
    f1_mean_hz=500, f2_mean_hz=1550, f3_mean_hz=2650, f2_f1_diff_hz=1050, f3_f2_diff_hz=1100,
    jitter_local_pct=2.2, shimmer_local_pct=10, hnr_db=13, spectral_centroid_mean_hz=1700,
    voiced_seconds=3, duration_seconds=5,
)


def test_a_typical_voice_is_familiar():
    assert unfamiliar_groups(TYPICAL) == []


def test_names_only_the_groups_outside_the_limits():
    assert unfamiliar_groups(replace(TYPICAL, f0_mean_hz=377)) == ["tono"]
    assert unfamiliar_groups(replace(TYPICAL, f1_mean_hz=260, hnr_db=25)) == ["resonancia", "claridad"]


def test_limits_cover_every_feature_but_the_pitch_range():
    checked = {name for limits in LIMITS.values() for name in limits}
    assert checked == set(FEATURE_NAMES) - {"f0_range_semitones"}


def test_analyze_reports_unfamiliar_groups(client, sine_wav_bytes):
    body = client.post("/api/v1/analyze", files={"file": ("t.wav", sine_wav_bytes, "audio/wav")}).json()
    assert "claridad" in body["unfamiliar"]  # un tono puro es más limpio que cualquier voz
