"""Lo que protege al servidor cuando es público: topes de uso y entradas hostiles."""

from __future__ import annotations

import io
import json
import threading

import numpy as np
import pytest
import soundfile as sf
from starlette.websockets import WebSocketDisconnect

from app.api import routes_stream
from app.limits import RateLimiter

HANDSHAKE = json.dumps({"sample_rate": 16000})


def _post(client, data: bytes, name: str = "a.wav"):
    return client.post("/api/v1/analyze", files={"file": (name, data, "audio/wav")})


def _close_code(ws) -> int:
    with pytest.raises(WebSocketDisconnect) as closed:
        ws.receive_json()
    return closed.value.code


def test_rate_limiter_blocks_then_forgets():
    now = [0.0]
    limiter = RateLimiter(2, clock=lambda: now[0])
    assert [limiter.retry_after("a") for _ in range(2)] == [0, 0]
    assert limiter.retry_after("a") > 0
    assert limiter.retry_after("b") == 0  # otra persona no paga por la primera
    now[0] = 61
    assert limiter.retry_after("a") == 0
    assert set(limiter._hits) == {"a"}  # la IP de "b" ya se olvidó


def test_analyze_over_the_limit_says_when_to_retry(client):
    client.app.state.limits.analyze.per_minute = 1
    assert _post(client, b"x").status_code == 400
    response = _post(client, b"x")
    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0


def test_analyze_answers_busy_when_every_slot_is_taken(client, sine_wav_bytes, monkeypatch):
    limits = client.app.state.limits
    limits._max_wait = 0.2
    release = threading.Event()
    entered = threading.Semaphore(0)

    def slow(*args):
        entered.release()
        release.wait(100)
        raise routes_stream.InsufficientVoiceError("fin")

    monkeypatch.setattr("app.api.routes_analysis.extract_features", slow)
    threads = [threading.Thread(target=_post, args=(client, sine_wav_bytes)) for _ in range(2)]
    for t in threads:
        t.start()
    for _ in threads:
        assert entered.acquire(timeout=100)
    try:
        assert client.get("/health").status_code == 200  # el resto sigue vivo
        assert _post(client, sine_wav_bytes).status_code == 503
    finally:
        release.set()
        for t in threads:
            t.join()


@pytest.mark.parametrize("channels,rate", [(8, 16000), (1, 400_000)])
def test_audio_that_would_explode_in_memory_is_rejected(client, channels, rate):
    buffer = io.BytesIO()
    sf.write(buffer, np.zeros((2000, channels)), rate, format="WAV")
    assert _post(client, buffer.getvalue()).status_code == 400


def test_nan_audio_is_rejected(client):
    buffer = io.BytesIO()
    sf.write(buffer, np.full(16000, np.nan), 16000, format="WAV", subtype="FLOAT")
    assert _post(client, buffer.getvalue()).status_code == 400


@pytest.mark.parametrize("name", ["a.\x00b", "a." + "x" * 5000, "../../etc/passwd", "a.b\\c", "²"])
def test_odd_filenames_and_errors_reveal_nothing(client, name):
    response = _post(client, b"basura", name)
    assert response.status_code in (400, 422)
    assert "tmp" not in response.text.lower()
    assert "temp" not in response.text.lower()


@pytest.mark.parametrize(
    "send",
    [
        lambda ws: ws.send_bytes(b"abc"),  # bytes sueltos
        lambda ws: ws.send_text("hola"),
        lambda ws: ws.send_bytes(b"\0" * (routes_stream.MAX_CHUNK_BYTES + 2)),
    ],
)
def test_stream_closes_on_bad_data(client, send):
    with client.websocket_connect("/api/v1/stream") as ws:
        ws.send_text(HANDSHAKE)
        send(ws)
        assert _close_code(ws) == routes_stream.CLOSE_BAD_DATA


@pytest.mark.parametrize("handshake", ["[]", "{}", '{"sample_rate": 1e999}', '{"sample_rate": 1}', "[" * 100_000], ids=range(5))
def test_stream_rejects_hostile_handshakes(client, handshake):
    with client.websocket_connect("/api/v1/stream") as ws:
        ws.send_text(handshake)
        assert _close_code(ws) == 1002


def test_stream_cuts_audio_faster_than_speech(client):
    with client.websocket_connect("/api/v1/stream") as ws:
        ws.send_text(HANDSHAKE)
        for _ in range(12):  # 24 s de silencio de golpe
            ws.send_bytes(b"\0" * 64000)
        assert _close_code(ws) == routes_stream.CLOSE_POLICY


def test_stream_limits_connections_and_frees_them(client):
    limits = client.app.state.limits
    limits.max_streams_per_client = 1
    with client.websocket_connect("/api/v1/stream") as first:
        first.send_text(HANDSHAKE)
        with client.websocket_connect("/api/v1/stream") as second:
            assert _close_code(second) == routes_stream.CLOSE_BUSY
        first.send_text("fin")
        _close_code(first)
    assert not limits.open_streams


def test_stream_rejects_other_sites(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/stream", headers={"origin": "https://ajeno.example"}):
            pass
    with client.websocket_connect("/api/v1/stream", headers={"origin": "http://testserver"}) as ws:
        ws.send_text("{}")
        assert _close_code(ws) == 1002
