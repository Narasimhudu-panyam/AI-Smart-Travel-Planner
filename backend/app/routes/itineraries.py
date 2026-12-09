from fastapi import APIRouter, status

from app.dependencies import repository
from app.models import ItineraryUpdate

router = APIRouter(prefix="/api/itineraries", tags=["Itineraries"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_itinerary(payload: ItineraryUpdate):
    return await repository.create_itinerary(payload)


@router.get("")
async def list_itineraries(trip_id: str | None = None):
    return await repository.list_itineraries(trip_id)


@router.get("/{itinerary_id}")
async def get_itinerary(itinerary_id: str):
    return await repository.get_itinerary(itinerary_id)


@router.patch("/{itinerary_id}")
async def update_itinerary(itinerary_id: str, payload: ItineraryUpdate):
    return await repository.update_itinerary(itinerary_id, payload)


@router.delete("/{itinerary_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_itinerary(itinerary_id: str):
    await repository.delete_itinerary(itinerary_id)
