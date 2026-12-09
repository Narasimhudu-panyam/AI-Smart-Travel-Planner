from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.models import PlacesResponse
from app.services.places import fetch_place_photo, geocode_destination, search_popular_places

router = APIRouter(prefix="/api", tags=["Places"])


@router.get("/places", response_model=PlacesResponse)
async def list_places(
    destination: str,
    page_token: str | None = None,
    current_settings: Settings = Depends(get_settings),
) -> PlacesResponse:
    return await search_popular_places(destination, page_token, current_settings)


@router.get("/places/photo")
async def place_photo(name: str, current_settings: Settings = Depends(get_settings)):
    return await fetch_place_photo(name, current_settings)


@router.get("/geocode")
async def geocode(destination: str, current_settings: Settings = Depends(get_settings)):
    coords = await geocode_destination(destination, current_settings)
    if coords:
        return {"destination": destination, "latitude": coords[0], "longitude": coords[1]}
    return {"destination": destination, "latitude": None, "longitude": None}
