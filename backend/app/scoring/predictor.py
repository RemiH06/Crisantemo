"""Traduce el vector de features a un score 0-100 usando el modelo calibrado."""

from __future__ import annotations

import math
from dataclasses import dataclass

from acoustic_features import AcousticFeatures

from .model_loader import ModelBundle


# Cuánto se mueve el score al cambiar de frase, en log-odds. Con este valor el
# rango atina en 68 % de las tomas y en 61 % de las intermedias. Medido con pedazos de 3 s de la misma toma
# (training/scripts/_dev_score_stability.py). En log-odds el rango sale ancho
# en las voces intermedias y angosto en los extremos, como en los datos. No se
# angosta con tomas más largas porque eso no se ha podido medir.
SCORE_SPREAD_LOGIT = 1.4


@dataclass
class Prediction:
    score: float
    low: float
    high: float
    confidence: float


def score_range(proba: float) -> tuple[float, float]:
    p = min(max(proba, 1e-6), 1 - 1e-6)
    center = math.log(p / (1 - p))
    low, high = (100 / (1 + math.exp(-(center + d))) for d in (-SCORE_SPREAD_LOGIT, SCORE_SPREAD_LOGIT))
    return low, high


def predict(bundle: ModelBundle, features: AcousticFeatures) -> Prediction:
    """Corre el modelo calibrado sobre el vector de features de una grabación.

    El modelo fue calibrado (CalibratedClassifierCV) en 06_export_model.py
    justamente para que predict_proba sea un score 0-100 confiable, no solo
    una probabilidad de clasificación binaria.
    """
    vector = features.to_vector().reshape(1, -1)
    proba_feminine = float(bundle.model.predict_proba(vector)[0, 1])
    score = proba_feminine * 100
    # Qué tan lejos está la probabilidad calibrada del punto de máxima
    # incertidumbre (0.5), normalizado a 0-1.
    confidence = abs(proba_feminine - 0.5) * 2
    low, high = score_range(proba_feminine)
    return Prediction(score=score, low=low, high=high, confidence=confidence)
