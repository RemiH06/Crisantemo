"""
Calcula los límites de backend/app/scoring/familiarity.py y comprueba que
sirvan: fuera de ellos el modelo debe equivocarse más que dentro.

Usa solo voces reales (es-mx), sin sintéticas. Correr después de reentrenar y
copiar los límites que imprime.

Uso (desde la raíz del repo):
    python training/scripts/_dev_familiarity_limits.py
"""

from __future__ import annotations

import joblib
import pandas as pd

from acoustic_features import FEATURE_NAMES
from common import PROCESSED_DIR

MODEL_PATH = PROCESSED_DIR.parent.parent.parent / "models" / "crisantemo_v1.joblib"
TAIL = 0.0025
CHECKED = [name for name in FEATURE_NAMES if name != "f0_range_semitones"]


def real_voices(split: str) -> pd.DataFrame:
    df = pd.read_parquet(PROCESSED_DIR / f"features_{split}.parquet")
    return df[df.audio_path.astype(str).str.startswith("es-mx")]


def main() -> None:
    train = real_voices("train")
    held_out = pd.concat([real_voices("val"), real_voices("test")])
    low, high = train[CHECKED].quantile(TAIL), train[CHECKED].quantile(1 - TAIL)
    for name in CHECKED:
        print(f'"{name}": ({low[name]:.2f}, {high[name]:.2f}),')

    outside = ((held_out[CHECKED] < low) | (held_out[CHECKED] > high)).any(axis=1).to_numpy()
    says_feminine = joblib.load(MODEL_PATH).predict_proba(held_out[FEATURE_NAMES].to_numpy())[:, 1] > 0.5
    wrong = says_feminine != (held_out.label == 1).to_numpy()
    print(f"\nval y test: {outside.mean() * 100:.1f}% fuera de los límites ({outside.sum()} de {len(outside)})")
    print(f"se equivoca {wrong[outside].mean() * 100:.0f}% fuera y {wrong[~outside].mean() * 100:.0f}% dentro")


if __name__ == "__main__":
    main()
