"""Límites de uso: por persona (IP) y del servidor completo.

Todo vive en memoria y se olvida al minuto. Las IP nunca se escriben a disco
ni a logs (ver docs/ETHICS_PRIVACY.md). Un solo proceso: con varios workers
cada uno llevaría su propia cuenta.
"""

from __future__ import annotations

import asyncio
import ipaddress
import time
from collections import defaultdict, deque
from collections.abc import Callable
from typing import Any

from starlette.concurrency import run_in_threadpool
from starlette.requests import HTTPConnection

WINDOW_SECONDS = 60.0


class BusyError(RuntimeError):
    """Todos los lugares de análisis siguieron ocupados durante la espera."""


def client_key(connection: HTTPConnection) -> str:
    """IP de quien se conecta. En IPv6 cuenta la red /64, que es lo que recibe
    una casa: por dirección suelta bastaría con cambiarla para saltarse el límite."""
    host = connection.client.host if connection.client else "desconocido"
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return host
    if address.version == 6:
        return str(ipaddress.ip_network(f"{address}/64", strict=False))
    return host


class RateLimiter:
    """Ventana deslizante de un minuto por clave."""

    def __init__(self, per_minute: int, clock: Callable[[], float] = time.monotonic):
        self.per_minute = per_minute
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}

    def retry_after(self, key: str) -> int:
        """Cuenta un intento. Regresa 0 si pasa, o los segundos por esperar."""
        now = self._clock()
        self._forget_old(now)
        hits = self._hits.setdefault(key, deque())
        if len(hits) >= self.per_minute:
            return max(1, int(hits[0] + WINDOW_SECONDS - now) + 1)
        hits.append(now)
        return 0

    def _forget_old(self, now: float) -> None:
        for key in list(self._hits):
            hits = self._hits[key]
            while hits and hits[0] <= now - WINDOW_SECONDS:
                hits.popleft()
            if not hits:
                del self._hits[key]


class Limits:
    def __init__(self, settings: Any):
        self.analyze = RateLimiter(settings.analyze_per_minute)
        self.stream = RateLimiter(settings.streams_per_minute)
        self.max_streams = settings.max_streams
        self.max_streams_per_client = settings.max_streams_per_client
        self.open_streams: dict[str, int] = defaultdict(int)
        self._slots = asyncio.Semaphore(settings.analysis_slots)
        self._max_wait = settings.analysis_wait_seconds

    async def run(self, function: Callable, *args: Any) -> Any:
        """Corre trabajo pesado en un hilo, para no congelar a las demás
        personas conectadas, y con un tope de cuántos corren a la vez."""
        try:
            await asyncio.wait_for(self._slots.acquire(), self._max_wait)
        except TimeoutError as exc:
            raise BusyError from exc
        try:
            return await run_in_threadpool(function, *args)
        finally:
            self._slots.release()

    def open_stream(self, key: str) -> bool:
        full = sum(self.open_streams.values()) >= self.max_streams
        if full or self.open_streams[key] >= self.max_streams_per_client:
            return False
        self.open_streams[key] += 1
        return True

    def close_stream(self, key: str) -> None:
        self.open_streams[key] -= 1
        if self.open_streams[key] <= 0:
            del self.open_streams[key]
