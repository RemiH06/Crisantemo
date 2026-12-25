"""
Calcula el límite de backend/app/audio/noise.py y comprueba que sirva: en las
tomas reales más ruidosas el modelo debe equivocarse más que en el resto.

Usa voces reales (es-mx) de val y test. El límite deja fuera al 5 % con más
ruido de fondo.

Uso (desde la raíz del repo):
    python training/scripts/_dev_noise_limit.py
"""

from __future__ import annotations

import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from acoustic_features import FEATURE_NAMES, load_audio_mono
from common import PROCESSED_DIR, RAW_DIR

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.audio.noise import NOISY_BELOW_DB, voice_over_background_db  # noqa: E402

WORKERS = 3


def measure(path: str) -> float:
    return voice_over_background_db(*load_audio_mono(RAW_DIR / path.replace("\\", "/")))


def main() -> None:
    df = pd.concat(pd.read_parquet(PROCESSED_DIR / f"features_{split}.parquet") for split in ("val", "test"))
    df = df[df.audio_path.astype(str).str.startswith("es-mx")]
    with ProcessPoolExecutor(WORKERS) as pool:
        level = np.array(list(pool.map(measure, df.audio_path, chunksize=20)))
    model = joblib.load(ROOT / "models" / "crisantemo_v1.joblib")
    wrong = (model.predict_proba(df[FEATURE_NAMES].to_numpy())[:, 1] > 0.5) != (df.label == 1).to_numpy()
    print(f"{len(df)} voces; percentil 5: {np.percentile(level, 5):.1f} dB (en uso: {NOISY_BELOW_DB})")
    noisy = level < NOISY_BELOW_DB
    print(f"marca {noisy.mean() * 100:.1f}% ({noisy.sum()}): se equivoca {wrong[noisy].mean() * 100:.0f}%, "
          f"contra {wrong[~noisy].mean() * 100:.0f}% en el resto")


if __name__ == "__main__":
    main()
