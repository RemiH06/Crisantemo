"""¿El modelo conoce tomas como esta?

Un modelo de árboles contesta con la misma seguridad ante algo que nunca oyó.
Si una medida se sale de casi todas las voces reales con las que aprendió, el
score vale menos y hay que decirlo.

Los límites son los percentiles 0.25 y 99.75 de las voces reales de train. En
val y test marcan 4.6 % de las tomas, y ahí el modelo se equivoca 20 % de las
veces contra 6 % en el resto. Salen de
training/scripts/_dev_familiarity_limits.py: al reentrenar hay que recalcularlos.

f0_range_semitones queda fuera: un solo salto del detector de tono la dispara.
"""

from __future__ import annotations

from acoustic_features import AcousticFeatures

LIMITS: dict[str, dict[str, tuple[float, float]]] = {
    "tono": {"f0_mean_hz": (98.34, 274.30), "f0_std_hz": (5.33, 120.27)},
    "resonancia": {
        "f1_mean_hz": (339.57, 724.35),
        "f2_mean_hz": (991.43, 2122.14),
        "f3_mean_hz": (2175.94, 3179.58),
        "f2_f1_diff_hz": (534.81, 1679.01),
        "f3_f2_diff_hz": (673.09, 1646.85),
    },
    "claridad": {
        "jitter_local_pct": (1.08, 4.99),
        "shimmer_local_pct": (5.53, 19.53),
        "hnr_db": (4.87, 20.75),
    },
    "brillo": {"spectral_centroid_mean_hz": (813.83, 2929.97)},
}


def unfamiliar_groups(features: AcousticFeatures) -> list[str]:
    """Grupos de medidas que se salen de lo que el modelo conoce; [] si ninguno."""
    return [
        group
        for group, limits in LIMITS.items()
        if any(not low <= getattr(features, name) <= high for name, (low, high) in limits.items())
    ]
