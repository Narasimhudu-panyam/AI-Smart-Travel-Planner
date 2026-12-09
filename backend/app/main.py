import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.dependencies import database, settings
from app.routes import dashboard, expenses, health, itineraries, places, trips, uploads, users
from app.services.ai import AIServiceError
from app.services.database import DatabaseError
from app.services.places import GoogleMapsServiceError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await database.connect()
    yield
    await database.close()


app = FastAPI(title=settings.app_name, version="1.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(DatabaseError)
async def database_exception_handler(_: Request, exc: DatabaseError) -> JSONResponse:
    logger.error("Database error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database service is temporarily unavailable."},
    )


@app.exception_handler(AIServiceError)
async def ai_service_exception_handler(_: Request, exc: AIServiceError) -> JSONResponse:
    logger.warning("AI service error: %s", exc)
    return JSONResponse(status_code=status.HTTP_502_BAD_GATEWAY, content={"detail": str(exc)})


@app.exception_handler(GoogleMapsServiceError)
async def google_maps_exception_handler(_: Request, exc: GoogleMapsServiceError) -> JSONResponse:
    logger.warning("Google Maps service error: %s", exc)
    return JSONResponse(status_code=status.HTTP_502_BAD_GATEWAY, content={"detail": str(exc)})


@app.exception_handler(KeyError)
async def not_found_exception_handler(_: Request, __: KeyError) -> JSONResponse:
    return JSONResponse(status_code=status.HTTP_404_NOT_FOUND, content={"detail": "Resource not found."})


app.include_router(health.router)
app.include_router(dashboard.router)
app.include_router(trips.router)
app.include_router(places.router)
app.include_router(users.router)
app.include_router(itineraries.router)
app.include_router(expenses.router)
app.include_router(uploads.router)

logger.info("CORS allowlist configured for: %s", settings.cors_origins)
logger.info("FastAPI routes loaded: %s", [route.path for route in app.routes])
