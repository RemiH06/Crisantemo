"""
Corre el modelo exportado contra un set de grabaciones reales de personas
conocidas (no Common Voice), para validación manual reproducible en vez de
pegar features a mano cada vez (ver docs/TRAINING_REPRODUCTION.md, los 5-9
"casos de prueba reales" que se fueron acumulando así durante la sesión).

Estructura esperada en training/data/known_voices/ (local, nunca se sube al
repo, ver .gitignore):

    known_voices/
      persona_a/
        normal_1.wav
        normal_2.wav
        normal_3.wav
        aguda_1.wav
        aguda_2.wav
        aguda_3.wav
        grave_1.wav
        grave_2.wav
        grave_3.wav
      persona_b/
        ...

- Una carpeta por persona, con un nombre anónimo (persona_a/b/c, no nombres
  reales), igual que los "casos de prueba reales" nunca identificaron a
  nadie por nombre.
- El nombre del archivo debe empezar con "normal", "aguda" o "grave"
  (el número y la extensión no importan; cualquier formato que soundfile o
  librosa puedan leer sirve, incluido lo que graba el navegador).
- Antes de grabar a alguien más que a ti mismo: pídele su consentimiento
  explícito, explicando que se queda solo en tu máquina (no se sube al
  repo ni a ningún lado) y para qué se usa (probar el modelo, no
  entrenarlo, ver nota abajo).

IMPORTANTE: esto es un set de VALIDACIÓN, no de entrenamiento. No mezclar
estas grabaciones al pipeline de 01-06: son muy pocas personas para eso
(sobreajustaría a sus voces específicas, el mismo problema que ya se
documentó con "más datos" en la sección 4.4), y mezclarlas quitaría la
única señal independiente que tenemos para saber si el modelo generaliza
de verdad o no.

Este script no juzga qué score "debería" dar cada caso: cada persona sabe
qué buscaba en su propia grabación, el script solo reporta score + features
clave para que quien lo corra lo interprete.

Uso:
    python scripts/_dev_known_voices_eval.py
"""

from __future__ import annotations

from pathlib import Path

import joblib
import pandas as pd

from acoustic_features import (
    InsufficientVoiceError,
    UnstableVoiceError,
    extract_features,
    load_audio_mono,
)
from common import KNOWN_VOICES_DIR, REPORTS_DIR

REPO_MODELS_DIR = Path(__file__).resolve().parent.parent.parent / "models"
AUDIO_EXTENSIONS = (".wav", ".mp3", ".webm", ".ogg", ".m4a", ".flac")
CATEGORY_PREFIXES = ("normal", "aguda", "grave")


def _markdown_table(df: pd.DataFrame, index: bool = False) -> str:
    """Tabla markdown sin depender de tabulate (no es una dependencia ya
    instalada del proyecto, y una tabla de este tamaño no la amerita)."""
    display_df = df.reset_index() if index else df
    header = list(display_df.columns.astype(str))
    lines = [
        "| " + " | ".join(header) + " |",
        "| " + " | ".join("---" for _ in header) + " |",
    ]
    for _, row in display_df.iterrows():
        lines.append("| " + " | ".join(str(v) for v in row) + " |")
    return "\n".join(lines)


def _category_for(filename: str) -> str | None:
    stem = filename.lower()
    for prefix in CATEGORY_PREFIXES:
        if stem.startswith(prefix):
            return prefix
    return None


def main() -> None:
    model = joblib.load(REPO_MODELS_DIR / "crisantemo_v1.joblib")

    person_dirs = sorted(p for p in KNOWN_VOICES_DIR.iterdir() if p.is_dir())
    if not person_dirs:
        print(
            f"No hay ninguna carpeta en {KNOWN_VOICES_DIR}. "
            "Ver el docstring de este script para la estructura esperada."
        )
        return

    rows = []
    skipped: list[tuple[str, str]] = []
    for person_dir in person_dirs:
        for audio_path in sorted(person_dir.iterdir()):
            if audio_path.suffix.lower() not in AUDIO_EXTENSIONS:
                continue
            category = _category_for(audio_path.stem)
            if category is None:
                skipped.append((str(audio_path), "nombre no empieza con normal/aguda/grave"))
                continue
            try:
                samples, sr = load_audio_mono(audio_path)
                feats = extract_features(samples, sr)
            except (InsufficientVoiceError, UnstableVoiceError) as exc:
                skipped.append((str(audio_path), type(exc).__name__))
                continue
            vector = feats.to_vector().reshape(1, -1)
            score = float(model.predict_proba(vector)[0, 1] * 100)
            rows.append(
                {
                    "persona": person_dir.name,
                    "categoria": category,
                    "archivo": audio_path.name,
                    "score": round(score, 1),
                    "f0_mean_hz": round(feats.f0_mean_hz, 1),
                    "f2_f1_diff_hz": round(feats.f2_f1_diff_hz, 1),
                    "hnr_db": round(feats.hnr_db, 1),
                    "jitter_local_pct": round(feats.jitter_local_pct, 2),
                    "shimmer_local_pct": round(feats.shimmer_local_pct, 2),
                }
            )

    if not rows:
        print("No se pudo procesar ninguna grabación (revisa los nombres de archivo).")
        return

    df = pd.DataFrame(rows).sort_values(["persona", "categoria", "archivo"])

    lines = ["# Evaluación contra voces conocidas (local, no forma parte del repo)", ""]
    lines.append(f"{len(df)} grabaciones procesadas de {df['persona'].nunique()} persona(s).")
    if skipped:
        lines.append(f"{len(skipped)} archivo(s) omitidos: {skipped}")
    lines.append("")
    lines.append("## Detalle por grabación")
    lines.append("")
    lines.append(_markdown_table(df))
    lines.append("")
    lines.append("## Promedio por persona y categoría")
    lines.append("")
    summary = df.groupby(["persona", "categoria"])["score"].agg(["mean", "std", "count"]).round(1)
    lines.append(_markdown_table(summary, index=True))

    report_path = REPORTS_DIR / "known_voices_eval.md"
    report_path.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))
    print(f"\nReporte guardado en {report_path}")


if __name__ == "__main__":
    main()
