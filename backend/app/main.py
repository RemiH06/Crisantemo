"""Punto de entrada de la API de Crisantemo (FastAPI)."""

from __future__ import annotations

from contextlib import asynccontextmanager

import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from acoustic_features import extract_features

from app.api.routes_analysis import router as analysis_router
from app.api.routes_health import router as health_router
from app.api.routes_stream import router as stream_router
from app.config import get_settings
from app.limits import Limits
from app.scoring.model_loader import ModelBundle, load_model_bundle
from app.scoring.predictor import predict
from app.streaming.session import WINDOW_SECONDS, StreamingSession


def warm_up(bundle: ModelBundle) -> None:
    """Analiza un tono sintético antes de atender a nadie. librosa compila parte
    de su código en el primer uso: en un contenedor nuevo tarda cerca de un
    minuto, y sin esto le tocaría esperar a la primera persona."""
    rate = 48000  # distinta a la del análisis, para compilar también el resampleo
    t = np.arange(int(WINDOW_SECONDS * rate)) / rate
    session = StreamingSession(sample_rate=rate)
    session.add_chunk((np.sin(2 * np.pi * 150 * t) * 16000).astype(np.int16).tobytes())
    predict(bundle, extract_features(*session.analysis_window()))


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.model_bundle = load_model_bundle(settings.model_path, settings.feature_schema_path)
    app.state.limits = Limits(settings)
    warm_up(app.state.model_bundle)
    yield


app = FastAPI(title="Crisantemo API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(analysis_router)
app.include_router(stream_router)
