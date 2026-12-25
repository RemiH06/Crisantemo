"""POST /api/v1/analyze. Ver docs/API.md para el contrato completo."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

from acoustic_features import InsufficientVoiceError, UnstableVoiceError, extract_features

from app.audio.decode import InvalidAudioError, decode_bytes, read_upload
from app.audio.noise import is_noisy
from app.config import get_settings
from app.limits import BusyError, Limits, client_key
from app.schemas import AnalyzeResponse, FeaturesOut, FeedbackOut, MetaOut
from app.scoring.familiarity import unfamiliar_groups
from app.scoring.feedback import Goal, build_feedback
from app.scoring.predictor import predict

router = APIRouter()


@router.post("/api/v1/analyze", response_model=AnalyzeResponse)
async def analyze(
    request: Request, file: UploadFile = File(...), goal: Goal = Form("explorar")
) -> AnalyzeResponse:
    limits: Limits = request.app.state.limits
    wait = limits.analyze.retry_after(client_key(request))
    if wait:
        raise HTTPException(
            status_code=429,
            detail=f"Van muchas tomas seguidas. Intenta de nuevo en {wait} segundos.",
            headers={"Retry-After": str(wait)},
        )

    bundle = request.app.state.model_bundle

    def work(raw_bytes: bytes):
        samples, sample_rate = decode_bytes(raw_bytes, file.filename)
        features = extract_features(samples, sample_rate)
        needed = get_settings().min_voiced_seconds
        if features.voiced_seconds < needed:
            raise InsufficientVoiceError(
                f"Hace falta un poco más de voz: contamos {features.voiced_seconds:.1f} segundos "
                f"y necesitamos al menos {needed:g}. Lee la frase completa, con calma y en un lugar callado."
            )
        noisy = is_noisy(samples, sample_rate, features.voiced_seconds)
        return features, predict(bundle, features), noisy

    try:
        features, prediction, noisy = await limits.run(work, await read_upload(file))
    except InvalidAudioError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except (InsufficientVoiceError, UnstableVoiceError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except BusyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Hay muchas personas practicando ahora. Intenta de nuevo en un momento.",
            headers={"Retry-After": "15"},
        ) from exc

    feedback = build_feedback(prediction.score, features, goal)

    feature_values = features.as_dict()
    feature_values.pop("voiced_seconds")
    feature_values.pop("duration_seconds")

    return AnalyzeResponse(
        score=prediction.score,
        score_low=prediction.low,
        score_high=prediction.high,
        unfamiliar=unfamiliar_groups(features),
        noisy=noisy,
        confidence=prediction.confidence,
        features=FeaturesOut(**feature_values),
        feedback=FeedbackOut(**feedback),
        meta=MetaOut(
            voiced_seconds=features.voiced_seconds,
            duration_seconds=features.duration_seconds,
        ),
    )
