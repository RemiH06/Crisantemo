from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.scoring.feedback import build_feedback


def _features(f0_mean_hz: float) -> SimpleNamespace:
    return SimpleNamespace(f0_mean_hz=f0_mean_hz, hnr_db=15.0, voiced_seconds=4.0)


def _kinds(score: float, f0: float, goal: str) -> set[str]:
    return {s["kind"] for s in build_feedback(score, _features(f0), goal)["suggestions"]}


# Voz grave con resonancia brillante (score alto) y voz aguda con resonancia
# oscura (score bajo): el mismo resultado se lee distinto según la meta.
@pytest.mark.parametrize(
    ("score", "f0", "goal", "expected"),
    [
        (80, 130, "femenina", {"acierto"}),
        (80, 130, "masculina", {"problema", "sugerencia"}),
        (20, 230, "femenina", {"problema", "sugerencia"}),
        (20, 230, "masculina", {"acierto"}),
    ],
)
def test_contrast_depends_on_goal(score, f0, goal, expected):
    assert _kinds(score, f0, goal) == expected


@pytest.mark.parametrize("goal", ["androgina", "explorar"])
@pytest.mark.parametrize(("score", "f0"), [(80, 130), (20, 230)])
def test_neutral_goals_never_grade(goal, score, f0):
    assert _kinds(score, f0, goal) == {"sugerencia"}


def test_analyze_accepts_goal_and_rejects_unknown(client, sine_wav_bytes):
    def post(goal):
        return client.post(
            "/api/v1/analyze",
            files={"file": ("tone.wav", sine_wav_bytes, "audio/wav")},
            data={"goal": goal},
        )

    assert post("masculina").status_code == 200
    assert post("otra").status_code == 422
