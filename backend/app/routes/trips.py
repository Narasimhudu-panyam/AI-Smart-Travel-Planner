import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from app.config import Settings, get_settings
from app.dependencies import repository
from app.models import TripPlan, TripRequest, TripUpdate
from app.services.ai import (
    _extract_json,
    _generate_intelligent_fallback_plan,
    generate_trip_plan,
    stream_trip_plan,
)
from app.services.weather import get_weather

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/trips", tags=["Trips"])


@router.post("/generate", response_model=TripPlan)
async def create_trip(
    request: TripRequest,
    stream: bool = False,
    current_settings: Settings = Depends(get_settings),
) -> TripPlan | StreamingResponse:
    if request.end_date < request.start_date:
        raise HTTPException(status_code=422, detail="End date must be on or after start date.")

    weather = await get_weather(request.destination, current_settings)

    if stream:
        async def event_stream():
            chunks: list[str] = []
            try:
                try:
                    async for chunk in stream_trip_plan(request, weather, current_settings):
                        chunks.append(chunk)
                        yield f"event: delta\ndata: {json.dumps({'text': chunk})}\n\n"

                    full_text = "".join(chunks)
                    payload = _extract_json(full_text)
                    payload["destination"] = payload.get("destination") or request.destination
                    payload["currency"] = request.currency
                    payload["start_date"] = str(request.start_date)
                    payload["end_date"] = str(request.end_date)
                    payload["duration_days"] = max((request.end_date - request.start_date).days + 1, 1)
                    payload["travelers"] = request.travelers
                    payload["travel_style"] = request.travel_style
                    payload["budget"] = request.budget
                    payload.setdefault(
                        "selected_attractions",
                        [item.model_dump(mode="json") for item in request.selected_attractions],
                    )
                    payload.setdefault("weather", weather)
                    payload.setdefault("map_query", request.destination)
                    plan = TripPlan(**payload, ai_provider="gemini")
                except Exception as exc:
                    logger.warning("Streaming itinerary generation fell back to standard generator: %s", exc)
                    plan = await generate_trip_plan(request, weather, current_settings)

                try:
                    saved_plan = await repository.save_generated_trip(request, plan)
                except Exception as db_exc:
                    logger.warning("Could not persist generated trip to database: %s", db_exc)
                    saved_plan = plan

                yield f"event: final\ndata: {saved_plan.model_dump_json()}\n\n"
            except Exception as outer_exc:
                logger.exception("Fatal error in event stream: %s", outer_exc)
                fallback_plan = _generate_intelligent_fallback_plan(request, weather)
                yield f"event: final\ndata: {fallback_plan.model_dump_json()}\n\n"

        return StreamingResponse(
            event_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    plan = await generate_trip_plan(request, weather, current_settings)
    try:
        return await repository.save_generated_trip(request, plan)
    except Exception as db_exc:
        logger.warning("Could not persist generated trip to database: %s", db_exc)
        return plan


@router.get("")
async def list_trips(user_id: str | None = None):
    try:
        return await repository.list_trips(user_id)
    except Exception as exc:
        logger.exception("GET /api/trips failed for user_id=%s", user_id)
        raise HTTPException(status_code=500, detail="Unable to load saved trips.") from exc


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_manual_trip(payload: TripUpdate):
    return await repository.create_trip(payload)


@router.get("/{trip_id}")
async def get_trip(trip_id: str):
    return await repository.get_trip(trip_id)


@router.patch("/{trip_id}")
async def update_trip(trip_id: str, payload: TripUpdate):
    return await repository.update_trip(trip_id, payload)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip(trip_id: str):
    await repository.delete_trip(trip_id)
