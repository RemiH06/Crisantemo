"""
¿Cuánto cambia el score si la misma persona, en la misma toma, dice otra cosa?

Toma clips de Common Voice que el modelo no usó para aprender (val y test, 6 s
o más), les quita el silencio de las orillas y compara el score del inicio
contra el del final, sin traslape. Misma voz y mismo micrófono: lo que cambie
es ruido del instrumento, no progreso de la persona.

val sí se usó para calibrar, así que el reporte lo separa de test.

Límite: Common Voice en este proyecto no trae client_id, así que no se puede
medir a la misma persona en días distintos ni juntar tomas de más de unos 8 s.

Uso (desde la raíz del repo; tarda unos minutos la primera vez):
    python training/scripts/_dev_score_stability.py
"""

from __future__ import annotations

import os

os.environ.setdefault("OMP_NUM_THREADS", "1")  # el paralelismo va por proceso

from concurrent.futures import ProcessPoolExecutor

import joblib
import librosa
import numpy as np
import pandas as pd
import soundfile as sf

from acoustic_features import (
    FEATURE_NAMES,
    InsufficientVoiceError,
    UnstableVoiceError,
    extract_features,
    load_audio_mono,
    normalize_amplitude,
)
from common import PROCESSED_DIR, RAW_DIR, REPORTS_DIR

MODEL_PATH = PROCESSED_DIR.parent.parent.parent / "models" / "crisantemo_v1.joblib"
CACHE = REPORTS_DIR / "score_stability_windows.csv"
MIN_SECONDS = 6.0
DURATIONS = (1.0, 1.5, 2.0, 3.0)
WORKERS = 2
GROUPS = {
    "tono": ["f0_mean_hz", "f0_std_hz", "f0_range_semitones"],
    "resonancia": ["f1_mean_hz", "f2_mean_hz", "f3_mean_hz", "f2_f1_diff_hz", "f3_f2_diff_hz"],
    "calidad de voz": ["jitter_local_pct", "shimmer_local_pct", "hnr_db"],
    "brillo": ["spectral_centroid_mean_hz"],
}


def windows(total: float) -> dict[str, tuple[float, float]]:
    out = {}
    for d in DURATIONS:
        out[f"ini_{d}"] = (0.0, d)
        out[f"fin_{d}"] = (total - d, total)
    out["ini_3.0_corrida"] = (0.05, 3.05)
    # Cada mitad de 3 s vista como tres ventanas de 2 s, para probar promedios.
    for k, start in enumerate((0.0, 0.5, 1.0)):
        out[f"ini_sub{k}"] = (start, start + 2.0)
        out[f"fin_sub{k}"] = (total - 3.0 + start, total - 1.0 + start)
    return out


def measure(item: tuple[str, int, str]) -> list[dict]:
    path, label, split = item
    samples, sr = load_audio_mono(RAW_DIR / path.replace("\\", "/"))
    samples, _ = librosa.effects.trim(samples, top_db=35)
    total = len(samples) / sr
    if total < MIN_SECONDS:
        return []
    rows = []
    for name, (a, b) in windows(total).items():
        row = {"clip": path, "label": label, "split": split, "ventana": name, "error": ""}
        try:
            feats = extract_features(normalize_amplitude(samples[int(a * sr) : int(b * sr)]), sr)
            row |= dict(zip(FEATURE_NAMES, feats.to_vector())) | {"voiced_seconds": feats.voiced_seconds}
        except (InsufficientVoiceError, UnstableVoiceError) as exc:
            row["error"] = type(exc).__name__
        rows.append(row)
    return rows


def collect() -> pd.DataFrame:
    if CACHE.exists():
        return pd.read_csv(CACHE, keep_default_na=True)
    items = []
    for split in ("val", "test"):
        manifest = pd.read_csv(PROCESSED_DIR / f"manifest_{split}.csv")
        manifest = manifest[manifest.audio_path.str.startswith("es-mx")]
        items += [
            (p, y, split)
            for p, y in zip(manifest.audio_path, manifest.label)
            if sf.info(str(RAW_DIR / p.replace("\\", "/"))).duration >= MIN_SECONDS
        ]
    with ProcessPoolExecutor(WORKERS) as pool:
        rows = [r for chunk in pool.map(measure, items, chunksize=8) for r in chunk]
    df = pd.DataFrame(rows)
    df.to_csv(CACHE, index=False)
    return df


def main() -> None:
    model = joblib.load(MODEL_PATH)
    df = collect()
    ok = df[df.f0_mean_hz.notna()].copy()

    def score(x) -> np.ndarray:
        return model.predict_proba(np.asarray(x, dtype=float))[:, 1] * 100

    ok["score"] = score(ok[FEATURE_NAMES])
    s = ok.pivot(index="clip", columns="ventana", values="score")
    split = ok.groupby("clip").split.first()

    def line(name: str, a: pd.Series, b: pd.Series) -> None:
        pair = pd.concat([a, b], axis=1).dropna()
        diff = (pair.iloc[:, 0] - pair.iloc[:, 1]).abs()
        crosses = ((pair.iloc[:, 0] > 50) != (pair.iloc[:, 1] > 50)).mean() * 100
        on_test = diff[split.reindex(diff.index) == "test"].median()
        print(
            f"{name:34s} n={len(diff):3d}  mediana {diff.median():5.1f}  (test {on_test:5.1f})  "
            f"p75 {diff.quantile(.75):5.1f}  p90 {diff.quantile(.9):5.1f}  "
            f">10 pts {(diff > 10).mean() * 100:3.0f}%  cruza el 50 {crosses:3.0f}%"
        )

    print(f"{df['clip'].nunique()} clips. Rechazados por ventana:")
    print(df[df.error.fillna("") != ""].groupby(["ventana", "error"]).size().to_string(), "\n")

    print("Inicio contra final de la misma toma")
    for d in DURATIONS:
        line(f"  {d} s", s[f"ini_{d}"], s[f"fin_{d}"])
    line("  3 s, corte movido 50 ms", s["ini_3.0"], s["ini_3.0_corrida"])

    print("\nMismos 3 s, otra forma de calcular")
    ini, fin = ([f"{side}_sub{k}" for k in range(3)] for side in ("ini", "fin"))
    line("  promedio de 3 ventanas", s[ini].mean(axis=1, skipna=False), s[fin].mean(axis=1, skipna=False))
    line("  mediana de 3 ventanas", s[ini].median(axis=1, skipna=False), s[fin].median(axis=1, skipna=False))

    middle = s[["ini_3.0", "fin_3.0"]].mean(axis=1)
    print("\n3 s, según qué tan extrema es la voz")
    for name, mask in {
        "  score medio 0-20 u 80-100": (middle < 20) | (middle > 80),
        "  score medio 20-80": middle.between(20, 80),
    }.items():
        line(name, s["ini_3.0"][mask], s["fin_3.0"][mask])

    print("\nQué mueve el score: cambiar solo un grupo de medidas del inicio por las del final (3 s)")
    a = ok[ok.ventana == "ini_3.0"].set_index("clip")[FEATURE_NAMES]
    b = ok[ok.ventana == "fin_3.0"].set_index("clip")[FEATURE_NAMES]
    both = a.index.intersection(b.index)
    a, b = a.loc[both], b.loc[both]
    for group, names in GROUPS.items():
        mixed = a.copy()
        mixed[names] = b[names]
        change = np.abs(score(mixed) - score(a))
        print(f"  {group:16s} mediana {np.median(change):5.1f}  p90 {np.quantile(change, .9):5.1f}")

    # De aquí sale SCORE_SPREAD_LOGIT (backend/app/scoring/predictor.py).
    # Cada par cuenta dos veces: partir de una mitad para predecir la otra.
    p = (s[["ini_3.0", "fin_3.0"]].dropna() / 100).clip(1e-6, 1 - 1e-6)
    logit = np.log(p / (1 - p)).to_numpy()
    seen, other = np.r_[logit[:, 0], logit[:, 1]], np.r_[logit[:, 1], logit[:, 0]]
    gap = np.abs(seen - other)
    on_test = np.tile((split.reindex(p.index) == "test").to_numpy(), 2)
    print("\nRango a 3 s: con un margen de 1.4 en log-odds atina en")
    for name, mask in {"todas": gap >= 0, "test": on_test, "score visto entre 20 y 80": np.abs(seen) < np.log(4)}.items():
        print(f"  {name}: {(gap[mask] <= 1.4).mean() * 100:.0f}% (n={mask.sum()})")

    print("\nReparto de scores a 3 s:", np.histogram(s["ini_3.0"].dropna(), bins=range(0, 101, 10))[0].tolist())


if __name__ == "__main__":
    main()
