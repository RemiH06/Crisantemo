FROM python:3.11.18-slim-bookworm

# libgomp1: lo pide lightgbm, que es el modelo.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg libsndfile1 libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin crisantemo

WORKDIR /app

# Versiones exactas y con hash, las mismas con las que pasan las pruebas.
# Para actualizarlas: docs/PUBLICAR.md.
COPY backend/requirements.lock /app/backend/requirements.lock
RUN pip install --no-cache-dir --require-hashes -r /app/backend/requirements.lock

COPY shared /app/shared
RUN pip install --no-cache-dir --no-deps /app/shared

COPY backend/app /app/app

# numba compila al vuelo y necesita dónde guardar; /tmp es lo único escribible
# en producción.
ENV NUMBA_CACHE_DIR=/tmp/numba PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER crisantemo

EXPOSE 9001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "9001"]
