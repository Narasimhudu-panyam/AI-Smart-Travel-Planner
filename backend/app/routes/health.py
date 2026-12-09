from fastapi import APIRouter

from app.dependencies import database, settings

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health() -> dict[str, str]:
    db_status = "connected" if database.db is not None else ("local_json" if database.local_mode else "disconnected")
    return {
        "status": "ok",
        "app": settings.app_name,
        "database": db_status,
    }
