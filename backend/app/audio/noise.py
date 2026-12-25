"""¿Hay tanto ruido de fondo que ya mueve el score?

Compara lo más fuerte de la toma (la voz) con lo más callado (las pausas). El
navegador limpia parte del ruido antes de mandarlo, pero en las pausas queda
suficiente para notarlo. La claridad (hnr_db) no sirve para esto: casi no
cambia con esos filtros puestos.

El límite sale de training/scripts/_dev_noise_limit.py y se probó con ruido
agregado; ver docs/TRAINING_REPRODUCTION.md, 4.19.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, sosfilt

NOISY_BELOW_DB = 39.0
# Con voz casi de corrido (un tarareo, una vocal sostenida) no hay pausas que
# escuchar, y la parte más callada también es voz.
MAX_VOICED_RATIO = 0.9
_FRAME_SECONDS = 0.03


def voice_over_background_db(samples: np.ndarray, sample_rate: int) -> float:
    """Decibeles entre el 5 % más fuerte y el 5 % más callado de la toma."""
    band = butter(4, (80, 7000), "band", fs=sample_rate, output="sos")
    frame = int(_FRAME_SECONDS * sample_rate)
    frames = np.lib.stride_tricks.sliding_window_view(sosfilt(band, samples), frame)[:: frame // 2]
    level_db = 10 * np.log10(np.mean(np.square(frames), axis=1) + 1e-9)
    quiet, loud = np.percentile(level_db, (5, 95))
    return float(loud - quiet)


def is_noisy(samples: np.ndarray, sample_rate: int, voiced_seconds: float) -> bool:
    if voiced_seconds > MAX_VOICED_RATIO * len(samples) / sample_rate:
        return False
    return voice_over_background_db(samples, sample_rate) < NOISY_BELOW_DB
