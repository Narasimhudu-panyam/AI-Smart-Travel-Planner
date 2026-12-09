import logging

from fastapi import APIRouter

from app.dependencies import repository

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
async def get_dashboard_summary(user_id: str | None = None):
    """Aggregate recent trips, total trips, saved favorites count, and total planned budget for the dashboard."""
    trips = []
    try:
        trips = await repository.list_trips(user_id)
    except Exception as exc:
        logger.warning("Dashboard failed loading trips for user_id=%s: %s", user_id, exc)

    favorite_destinations: list[str] = []
    if user_id:
        try:
            profile = await repository.get_user_profile(user_id)
            favorite_destinations = profile.get("favorite_destinations") or []
        except Exception:
            favorite_destinations = []

    total_budget = sum(float((trip.get("plan") or {}).get("budget") or 0) for trip in trips)
    total_days = sum(int((trip.get("plan") or {}).get("duration_days") or 0) for trip in trips)

    return {
        "total_trips": len(trips),
        "total_days": total_days,
        "saved_places_count": len(favorite_destinations),
        "favorite_destinations": favorite_destinations,
        "total_budget": total_budget,
        "recent_trips": trips[:4],
    }
