"""Decodifica el audio subido a un array mono, usando el decoder compartido.

Se escribe a un archivo temporal antes de decodificar porque la ruta de
ffmpeg/audioread que usa librosa para formatos comprimidos (webm/opus del
navegador) necesita una ruta de archivo real, no puede leer un buffer en
memoria directamente. El archivo temporal se borra apenas termina de
decodificarse (bloque finally), nunca sobrevive a la respuesta ni se escribe
a ningún lugar permanente (ver docs/ETHICS_PRIVACY.md).
"""

from __future__ import annotations

import os
import re
import tempfile

import numpy as np
import soundfile as sf
from audioread.ffdec import FFmpegAudioFile
from fastapi import UploadFile

from acoustic_features import load_audio_mono

# Ninguna grabación de práctica real se acerca a esto; son topes generosos
# para no rechazar a nadie de verdad, solo evitar subidas absurdas (por
# accidente o abuso). Ver docs/API.md.
MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20MB
MAX_DURATION_SECONDS = 120  # 2 minutos
# Un archivo chico puede declarar cientos de canales o una frecuencia absurda
# y ocupar gigas al descomprimirse. Ningún micrófono pasa de aquí.
MAX_CHANNELS = 2
MAX_SAMPLE_RATE = 192_000


class InvalidAudioError(ValueError):
    """El archivo subido está vacío, es demasiado grande/largo, o no se pudo decodificar."""


def _open_audio(path: str) -> str | FFmpegAudioFile:
    """Revisa el encabezado antes de descomprimir nada. Regresa lo que
    load_audio_mono debe leer: la ruta, o ffmpeg ya abierto si el formato no lo
    conoce libsndfile (webm del navegador). ffmpeg directo y no
    audioread.audio_open, que prueba otros lectores y deja el archivo abierto."""
    try:
        info = sf.info(path)
        source, channels, sample_rate = path, info.channels, info.samplerate
    except sf.LibsndfileError:
        source = FFmpegAudioFile(path)
        channels, sample_rate = source.channels, source.samplerate
    if channels > MAX_CHANNELS or sample_rate > MAX_SAMPLE_RATE:
        if source is not path:
            source.close()
        raise InvalidAudioError("El audio debe ser mono o estéreo, con una frecuencia normal")
    return source


async def read_upload(upload: UploadFile) -> bytes:
    # El tamaño se revisa antes de leer, para no cargarlo a memoria en balde.
    if upload.size is not None and upload.size > MAX_UPLOAD_BYTES:
        raise InvalidAudioError(
            f"El archivo es muy grande ({upload.size / 1024 / 1024:.1f}MB); "
            f"el límite es {MAX_UPLOAD_BYTES // 1024 // 1024}MB"
        )
    raw_bytes = await upload.read()
    if not raw_bytes:
        raise InvalidAudioError("El archivo subido está vacío")
    return raw_bytes


def decode_bytes(raw_bytes: bytes, filename: str | None) -> tuple[np.ndarray, int]:
    # La extensión la escribe quien sube el archivo: solo pasa si es normal.
    suffix = os.path.splitext(filename or "")[1]
    if not re.fullmatch(r"\.[A-Za-z0-9]{1,8}", suffix):
        suffix = ".bin"
    fd, tmp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(fd, "wb") as tmp_file:
            tmp_file.write(raw_bytes)
        try:
            # Un segundo de más basta para saber que se pasó, sin
            # descomprimir horas de audio.
            samples, sample_rate = load_audio_mono(
                _open_audio(tmp_path), max_seconds=MAX_DURATION_SECONDS + 1
            )
        except InvalidAudioError:
            raise
        except Exception as exc:  # librosa/audioread lanzan distintos tipos según el backend
            # Sin el detalle: trae la ruta del archivo temporal.
            raise InvalidAudioError("No se pudo decodificar el audio") from exc

        duration_seconds = len(samples) / sample_rate
        if duration_seconds > MAX_DURATION_SECONDS:
            raise InvalidAudioError(
                f"La grabación dura demasiado; el límite es {MAX_DURATION_SECONDS}s"
            )
        return samples, sample_rate
    finally:
        os.remove(tmp_path)
