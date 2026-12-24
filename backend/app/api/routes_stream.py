"""WS /api/v1/stream. Ver docs/API.md para el contrato completo.

Protocolo: el cliente manda un primer mensaje de texto (JSON) con
{"sample_rate": N}, y de ahí en adelante solo frames binarios con PCM Int16
mono continuo a esa frecuencia. El servidor no espera un handshake por
chunk, solo una vez al conectar.
"""

from __future__ import annotations

import asyncio
import json
import time
from urllib.parse import urlsplit

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from acoustic_features import FEATURE_NAMES, InsufficientVoiceError, UnstableVoiceError, extract_features

from app.config import get_settings
from app.limits import BusyError, Limits, client_key
from app.scoring.predictor import predict
from app.streaming.session import StreamingSession

router = APIRouter()

MIN_SAMPLE_RATE = 8000
MAX_SAMPLE_RATE = 192000

HANDSHAKE_SECONDS = 10
IDLE_SECONDS = 30  # sin recibir audio
MAX_SESSION_SECONDS = 30 * 60
MAX_CHUNK_BYTES = 64 * 1024  # el cliente manda 8 KB
# El audio en vivo llega a la velocidad en que se habla. Esta holgura cubre una
# red que se atora y suelta todo junto; más que eso es alguien inundando.
FLOOD_SLACK_SECONDS = 15

# Códigos de cierre que el frontend traduce a un mensaje (liveStream.js).
CLOSE_BAD_DATA = 1003
CLOSE_POLICY = 1008
CLOSE_BUSY = 1013
CLOSE_TOO_LONG = 4000
CLOSE_IDLE = 4001


def _same_site(websocket: WebSocket) -> bool:
    """Los navegadores dejan que cualquier página abra un WebSocket a otro
    sitio; CORS no lo impide. Sin Origin no es un navegador."""
    origin = websocket.headers.get("origin")
    if origin is None:
        return True
    return (
        urlsplit(origin).netloc == websocket.headers.get("host")
        or origin in get_settings().cors_origins_list
    )


@router.websocket("/api/v1/stream")
async def stream(websocket: WebSocket) -> None:
    if not _same_site(websocket):
        await websocket.close(code=CLOSE_POLICY)  # antes de aceptar: responde 403
        return
    await websocket.accept()

    limits: Limits = websocket.app.state.limits
    client = client_key(websocket)
    if limits.stream.retry_after(client) or not limits.open_stream(client):
        await websocket.close(code=CLOSE_BUSY)
        return
    try:
        await _serve(websocket, limits)
    except WebSocketDisconnect:
        pass
    finally:
        limits.close_stream(client)


async def _serve(websocket: WebSocket, limits: Limits) -> None:
    try:
        handshake = json.loads(
            await asyncio.wait_for(websocket.receive_text(), HANDSHAKE_SECONDS)
        )
        sample_rate = int(handshake["sample_rate"])
        if not (MIN_SAMPLE_RATE <= sample_rate <= MAX_SAMPLE_RATE):
            raise ValueError("sample_rate fuera de rango")
    except (KeyError, ValueError, TypeError, OverflowError, RecursionError, TimeoutError):
        await websocket.close(code=1002, reason="handshake inválido")
        return

    session = StreamingSession(sample_rate=sample_rate)
    bundle = websocket.app.state.model_bundle
    started = time.monotonic()
    received_seconds = 0.0

    def work():
        samples, sr = session.analysis_window()
        features = extract_features(samples, sr)
        return features, predict(bundle, features)

    while True:
        elapsed = time.monotonic() - started
        if elapsed > MAX_SESSION_SECONDS:
            await websocket.close(code=CLOSE_TOO_LONG)
            return
        try:
            chunk = await asyncio.wait_for(websocket.receive_bytes(), IDLE_SECONDS)
            if len(chunk) > MAX_CHUNK_BYTES:
                raise ValueError("pedazo demasiado grande")
            session.add_chunk(chunk)
        except TimeoutError:
            await websocket.close(code=CLOSE_IDLE)
            return
        except (KeyError, ValueError):  # texto en vez de audio, o bytes sueltos
            await websocket.close(code=CLOSE_BAD_DATA)
            return

        received_seconds += len(chunk) / 2 / sample_rate
        if received_seconds > elapsed + FLOOD_SLACK_SECONDS:
            await websocket.close(code=CLOSE_POLICY)
            return
        if not session.ready_for_analysis():
            continue

        try:
            features, prediction = await limits.run(work)
        except (InsufficientVoiceError, UnstableVoiceError, BusyError):
            # Silencio, o la ventana cayó justo en medio de una transición de
            # tono, o el servidor está lleno: no hay nada confiable que
            # reportar todavía, se espera a la siguiente ventana.
            continue

        score_smoothed = session.smooth(prediction.score)
        feature_values = features.as_dict()
        await websocket.send_json(
            {
                "type": "score_update",
                "score": prediction.score,
                "score_smoothed": score_smoothed,
                "features": {name: feature_values[name] for name in FEATURE_NAMES},
            }
        )
