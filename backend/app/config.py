"""Configuración del backend, leída de variables de entorno (ver .env.example)."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    model_path: str = "/app/models/crisantemo_v1.joblib"
    feature_schema_path: str = "/app/models/feature_schema_v1.json"
    cors_origins: str = "http://localhost:9000"
    log_level: str = "info"

    # Con menos voz que esto el score depende más de las palabras que de la
    # persona (docs/TRAINING_REPRODUCTION.md, 4.17). Son unos 3 s hablando.
    min_voiced_seconds: float = 2.0

    # Límites (app/limits.py). Una toma tarda más de 6 s en grabarse y leerse:
    # nadie que practica llega a 12 por minuto.
    analyze_per_minute: int = 12
    streams_per_minute: int = 10
    max_streams: int = 8
    max_streams_per_client: int = 3
    analysis_slots: int = 2
    analysis_wait_seconds: float = 15.0

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
