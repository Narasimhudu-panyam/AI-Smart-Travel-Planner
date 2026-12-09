"""MongoDB Atlas connection and persistence services with automatic local JSON fallback.

This module owns the application-wide Motor client. When MONGODB_URI is not
configured or Atlas is unreachable (offline / no-API mode), it transparently
uses a local JSON store so the full website runs without external services.
"""

import json
import logging
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, ReturnDocument
from pymongo.errors import PyMongoError

from app.config import Settings
from app.models import (
    ExpenseCreate,
    ExpenseUpdate,
    ItineraryUpdate,
    TripPlan,
    TripRequest,
    TripUpdate,
    UserCreate,
    UserFavoritesUpdate,
    UserUpdate,
)

logger = logging.getLogger(__name__)
COLLECTIONS = ("users", "trips", "itineraries", "expenses")


class DatabaseError(RuntimeError):
    """Raised when Atlas is unavailable or an operation cannot be completed."""


class MongoDatabase:
    """Reusable Atlas connection (with local JSON fallback) used for FastAPI's lifespan."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.client: AsyncIOMotorClient | None = None
        self.db: AsyncIOMotorDatabase | None = None
        self.local_mode: bool = False
        self.local_file: Path = Path(__file__).resolve().parents[2] / "local_data.json"
        self._local_store: dict[str, dict[str, dict[str, Any]]] = {name: {} for name in COLLECTIONS}

    def _load_local_store(self) -> None:
        self._local_store = {name: {} for name in COLLECTIONS}
        if not self.local_file.exists():
            return
        try:
            data = json.loads(self.local_file.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                for name in COLLECTIONS:
                    bucket = data.get(name)
                    if isinstance(bucket, dict):
                        self._local_store[name] = bucket
        except Exception as exc:
            logger.warning("Could not read local store %s: %s", self.local_file, exc)

    def save_local_store(self) -> None:
        try:
            self.local_file.write_text(
                json.dumps(self._local_store, indent=2, default=str),
                encoding="utf-8",
            )
        except Exception as exc:
            logger.warning("Could not write local store %s: %s", self.local_file, exc)

    async def connect(self) -> None:
        if not self.settings.mongodb_uri:
            self.local_mode = True
            self._load_local_store()
            logger.info("MONGODB_URI not configured; using local JSON store (%s).", self.local_file)
            return
        try:
            self.client = AsyncIOMotorClient(self.settings.mongodb_uri, serverSelectionTimeoutMS=10_000)
            await self.client.admin.command("ping")
            self.db = self.client[self.settings.mongodb_database]
            self.local_mode = False
            await self._create_indexes()
            logger.info("Connected to MongoDB Atlas database '%s'.", self.settings.mongodb_database)
        except PyMongoError as exc:
            logger.warning("MongoDB Atlas unavailable (%s); falling back to local JSON store.", exc)
            await self.close()
            self.local_mode = True
            self._load_local_store()

    async def _create_indexes(self) -> None:
        assert self.db is not None
        await self.db.users.create_index("email", unique=True)
        await self.db.trips.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
        await self.db.itineraries.create_index([("trip_id", ASCENDING), ("created_at", DESCENDING)])
        await self.db.expenses.create_index([("trip_id", ASCENDING), ("created_at", DESCENDING)])

    async def close(self) -> None:
        if self.client:
            self.client.close()
            self.client = None
            self.db = None
            logger.info("MongoDB Atlas connection closed.")

    def collection(self, name: str):
        if self.db is None:
            raise DatabaseError("MongoDB Atlas is not connected.")
        return self.db[name]

    def local_bucket(self, name: str) -> dict[str, dict[str, Any]]:
        if name not in self._local_store:
            self._local_store[name] = {}
        return self._local_store[name]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _now_iso() -> str:
    return _now().isoformat()


def _clean(document: dict[str, Any] | None) -> dict[str, Any] | None:
    if document is None:
        return None
    doc = deepcopy(document)
    doc["id"] = str(doc.pop("_id"))
    return doc


class TravelRepository:
    """CRUD persistence for users, trips, itineraries, and expenses."""

    def __init__(self, database: MongoDatabase):
        self.database = database

    @property
    def _is_local(self) -> bool:
        return self.database.db is None

    async def _one(self, collection: str, item_id: str) -> dict[str, Any]:
        if self._is_local:
            item = self.database.local_bucket(collection).get(item_id)
            if not item:
                raise KeyError(item_id)
            return _clean(item)  # type: ignore[return-value]
        try:
            item = _clean(await self.database.collection(collection).find_one({"_id": item_id}))
        except PyMongoError as exc:
            logger.exception("Failed reading %s %s", collection, item_id)
            raise DatabaseError("Database read failed.") from exc
        if not item:
            raise KeyError(item_id)
        return item

    async def create_user(self, payload: UserCreate) -> dict[str, Any]:
        if self._is_local:
            now = _now_iso()
            bucket = self.database.local_bucket("users")
            email = payload.email.lower()
            existing = next(
                (
                    u
                    for u in bucket.values()
                    if u.get("email") == email or (payload.firebase_uid and u.get("firebase_uid") == payload.firebase_uid)
                ),
                None,
            )
            if existing:
                updates = {k: v for k, v in payload.model_dump(mode="json").items() if v is not None}
                updates["email"] = email
                if not updates.get("favorite_destinations") and "favorite_destinations" in existing:
                    updates.pop("favorite_destinations", None)
                existing.update(updates)
                existing["updated_at"] = now
                self.database.save_local_store()
                return _clean(existing)  # type: ignore[return-value]
            user_id = str(uuid4())
            doc = {"_id": user_id, **payload.model_dump(mode="json"), "email": email, "created_at": now, "updated_at": now}
            bucket[user_id] = doc
            self.database.save_local_store()
            return _clean(doc)  # type: ignore[return-value]

        now = _now()
        document = {"_id": str(uuid4()), **payload.model_dump(mode="json"), "created_at": now, "updated_at": now}
        document["email"] = document["email"].lower()
        try:
            identity_query: dict[str, Any] = {"email": document["email"]}
            if document.get("firebase_uid"):
                identity_query = {"$or": [{"email": document["email"]}, {"firebase_uid": document["firebase_uid"]}]}
            existing = await self.database.collection("users").find_one(identity_query)
            if existing:
                updates = {key: value for key, value in document.items() if key not in {"_id", "created_at"} and value is not None}
                if not updates.get("favorite_destinations") and "favorite_destinations" in existing:
                    updates.pop("favorite_destinations", None)
                updated = await self.database.collection("users").find_one_and_update({"_id": existing["_id"]}, {"$set": updates}, return_document=ReturnDocument.AFTER)
                return _clean(updated)  # type: ignore[return-value]
            await self.database.collection("users").insert_one(document)
            return _clean(document)  # type: ignore[return-value]
        except PyMongoError as exc:
            logger.exception("Failed creating user.")
            raise DatabaseError("User could not be created; the email may already exist.") from exc

    async def list_users(self) -> list[dict[str, Any]]:
        if self._is_local:
            return await self._list("users", {})
        try:
            return [_clean(item) async for item in self.database.collection("users").find().sort("created_at", DESCENDING)]
        except PyMongoError as exc:
            raise DatabaseError("Could not list users.") from exc

    async def get_user(self, user_id: str) -> dict[str, Any]:
        return await self._one("users", user_id)

    async def get_user_profile(self, firebase_uid: str) -> dict[str, Any]:
        if self._is_local:
            bucket = self.database.local_bucket("users")
            user = next((u for u in bucket.values() if u.get("firebase_uid") == firebase_uid), None)
            if user is None:
                user_id = str(uuid4())
                now = _now_iso()
                user = {
                    "_id": user_id,
                    "name": "Traveler",
                    "email": f"{firebase_uid}@travelflow.local",
                    "firebase_uid": firebase_uid,
                    "favorite_destinations": [],
                    "created_at": now,
                    "updated_at": now,
                }
                bucket[user_id] = user
                self.database.save_local_store()
            elif "favorite_destinations" not in user:
                user["favorite_destinations"] = []
                user["updated_at"] = _now_iso()
                self.database.save_local_store()
            return _clean(user)  # type: ignore[return-value]

        try:
            user = await self.database.collection("users").find_one({"firebase_uid": firebase_uid})
            if user is not None and "favorite_destinations" not in user:
                user = await self.database.collection("users").find_one_and_update(
                    {"_id": user["_id"]},
                    {"$set": {"favorite_destinations": [], "updated_at": _now()}},
                    return_document=ReturnDocument.AFTER,
                )
        except PyMongoError as exc:
            logger.exception("Could not load user profile for Firebase UID %s", firebase_uid)
            raise DatabaseError("Could not load user profile.") from exc
        if user is None:
            raise KeyError(firebase_uid)
        return _clean(user)  # type: ignore[return-value]

    async def update_user_favorites(self, firebase_uid: str, payload: UserFavoritesUpdate) -> dict[str, Any]:
        if self._is_local:
            profile = await self.get_user_profile(firebase_uid)
            bucket = self.database.local_bucket("users")
            user = bucket[profile["id"]]
            user["favorite_destinations"] = payload.favorite_destinations
            user["updated_at"] = _now_iso()
            self.database.save_local_store()
            return _clean(user)  # type: ignore[return-value]

        try:
            user = await self.database.collection("users").find_one_and_update(
                {"firebase_uid": firebase_uid},
                {"$set": {"favorite_destinations": payload.favorite_destinations, "updated_at": _now()}},
                return_document=ReturnDocument.AFTER,
            )
        except PyMongoError as exc:
            logger.exception("Could not update favorite destinations for Firebase UID %s", firebase_uid)
            raise DatabaseError("Could not update favorite destinations.") from exc
        if user is None:
            raise KeyError(firebase_uid)
        return _clean(user)  # type: ignore[return-value]

    async def update_user(self, user_id: str, payload: UserUpdate) -> dict[str, Any]:
        if self._is_local:
            bucket = self.database.local_bucket("users")
            user = bucket.get(user_id)
            if not user:
                raise KeyError(user_id)
            updates = payload.model_dump(exclude_unset=True, mode="json")
            if "email" in updates:
                updates["email"] = updates["email"].lower()
            updates["updated_at"] = _now_iso()
            user.update(updates)
            self.database.save_local_store()
            return _clean(user)  # type: ignore[return-value]

        updates = payload.model_dump(exclude_unset=True, mode="json")
        if "email" in updates:
            updates["email"] = updates["email"].lower()
        updates["updated_at"] = _now()
        try:
            result = await self.database.collection("users").find_one_and_update({"_id": user_id}, {"$set": updates}, return_document=ReturnDocument.AFTER)
        except PyMongoError as exc:
            raise DatabaseError("Could not update user.") from exc
        if not result:
            raise KeyError(user_id)
        return _clean(result)  # type: ignore[return-value]

    async def delete_user(self, user_id: str) -> None:
        await self._delete("users", user_id)

    async def save_generated_trip(self, request: TripRequest, plan: TripPlan) -> TripPlan:
        """Persist the complete AI result in itineraries and its trip summary in trips."""
        trip_id, itinerary_id = str(uuid4()), str(uuid4())
        plan.id = trip_id
        request_data = request.model_dump(mode="json")
        ai_response = plan.model_dump(mode="json")
        now = _now_iso() if self._is_local else _now()

        trip = {
            "_id": trip_id, "user_id": request.user_id, "destination": request.destination,
            "start_date": request.start_date.isoformat(), "end_date": request.end_date.isoformat(),
            "budget": request.budget, "currency": request.currency, "travelers": request.travelers,
            "travel_style": request.travel_style, "interests": request.interests,
            "selected_attractions": request_data["selected_attractions"], "weather": plan.weather,
            "packing_list": plan.packing_tips, "itinerary_id": itinerary_id, "created_at": now, "updated_at": now,
        }
        itinerary = {
            "_id": itinerary_id, "trip_id": trip_id, "user_id": request.user_id,
            "destination": request.destination, "travel_dates": {"start": request.start_date.isoformat(), "end": request.end_date.isoformat()},
            "selected_attractions": request_data["selected_attractions"], "weather": plan.weather,
            "budget": {"amount": request.budget, "currency": request.currency, "breakdown": plan.budget_breakdown},
            "packing_list": plan.packing_tips, "ai_response": ai_response, "created_at": now, "updated_at": now,
        }

        if self._is_local:
            self.database.local_bucket("trips")[trip_id] = trip
            self.database.local_bucket("itineraries")[itinerary_id] = itinerary
            self.database.save_local_store()
            logger.info("Saved generated itinerary %s for trip %s (local store)", itinerary_id, trip_id)
            return plan

        try:
            await self.database.collection("trips").insert_one(trip)
            await self.database.collection("itineraries").insert_one(itinerary)
            logger.info("Saved generated itinerary %s for trip %s", itinerary_id, trip_id)
            return plan
        except PyMongoError as exc:
            logger.exception("Failed saving generated trip.")
            raise DatabaseError("Generated itinerary could not be saved.") from exc

    async def list_trips(self, user_id: str | None = None) -> list[dict[str, Any]]:
        if self._is_local:
            trips = list(self.database.local_bucket("trips").values())
            if user_id:
                trips = [t for t in trips if t.get("user_id") == user_id]
            trips.sort(key=lambda t: str(t.get("created_at") or ""), reverse=True)
            itineraries = self.database.local_bucket("itineraries").values()
            output = []
            for trip in trips[:25]:
                trip_id = trip["_id"]
                itinerary = next((it for it in itineraries if it.get("trip_id") == trip_id), None)
                output.append(
                    {
                        "id": trip_id,
                        "user_id": trip.get("user_id"),
                        "plan": (itinerary or {}).get("ai_response"),
                        "created_at": trip.get("created_at"),
                    }
                )
            return output

        query = {"user_id": user_id} if user_id else {}
        try:
            output = []
            async for trip in self.database.collection("trips").find(query).sort("created_at", DESCENDING).limit(25):
                trip_id = trip["_id"]
                itinerary = await self.database.collection("itineraries").find_one({"trip_id": trip_id})
                output.append({"id": trip_id, "user_id": trip.get("user_id"), "plan": (itinerary or {}).get("ai_response"), "created_at": trip.get("created_at")})
            return output
        except PyMongoError as exc:
            logger.exception("Failed listing trips.")
            raise DatabaseError("Could not list trips.") from exc

    async def create_trip(self, payload: TripUpdate) -> dict[str, Any]:
        return await self._create("trips", payload)

    async def get_trip(self, trip_id: str) -> dict[str, Any]:
        return await self._one("trips", trip_id)

    async def update_trip(self, trip_id: str, payload: TripUpdate) -> dict[str, Any]:
        return await self._update("trips", trip_id, payload)

    async def delete_trip(self, trip_id: str) -> None:
        await self._delete("trips", trip_id)

    async def create_itinerary(self, payload: ItineraryUpdate) -> dict[str, Any]:
        return await self._create("itineraries", payload)

    async def list_itineraries(self, trip_id: str | None = None) -> list[dict[str, Any]]:
        return await self._list("itineraries", {"trip_id": trip_id} if trip_id else {})

    async def get_itinerary(self, item_id: str) -> dict[str, Any]:
        return await self._one("itineraries", item_id)

    async def update_itinerary(self, item_id: str, payload: ItineraryUpdate) -> dict[str, Any]:
        return await self._update("itineraries", item_id, payload)

    async def delete_itinerary(self, item_id: str) -> None:
        await self._delete("itineraries", item_id)

    async def create_expense(self, payload: ExpenseCreate) -> dict[str, Any]:
        return await self._create("expenses", payload)

    async def list_expenses(self, trip_id: str | None = None) -> list[dict[str, Any]]:
        return await self._list("expenses", {"trip_id": trip_id} if trip_id else {})

    async def get_expense(self, item_id: str) -> dict[str, Any]:
        return await self._one("expenses", item_id)

    async def update_expense(self, item_id: str, payload: ExpenseUpdate) -> dict[str, Any]:
        return await self._update("expenses", item_id, payload)

    async def delete_expense(self, item_id: str) -> None:
        await self._delete("expenses", item_id)

    async def _create(self, collection: str, payload: Any) -> dict[str, Any]:
        if self._is_local:
            now = _now_iso()
            item_id = str(uuid4())
            document = {"_id": item_id, **payload.model_dump(exclude_unset=True, mode="json"), "created_at": now, "updated_at": now}
            self.database.local_bucket(collection)[item_id] = document
            self.database.save_local_store()
            return _clean(document)  # type: ignore[return-value]

        now = _now()
        document = {"_id": str(uuid4()), **payload.model_dump(exclude_unset=True, mode="json"), "created_at": now, "updated_at": now}
        try:
            await self.database.collection(collection).insert_one(document)
            return _clean(document)  # type: ignore[return-value]
        except PyMongoError as exc:
            raise DatabaseError(f"Could not create {collection} item.") from exc

    async def _list(self, collection: str, query: dict[str, Any]) -> list[dict[str, Any]]:
        if self._is_local:
            items = list(self.database.local_bucket(collection).values())
            for key, value in query.items():
                items = [item for item in items if item.get(key) == value]
            items.sort(key=lambda item: str(item.get("created_at") or ""), reverse=True)
            return [_clean(item) for item in items]  # type: ignore[misc]

        try:
            return [_clean(item) async for item in self.database.collection(collection).find(query).sort("created_at", DESCENDING)]
        except PyMongoError as exc:
            raise DatabaseError(f"Could not list {collection}.") from exc

    async def _update(self, collection: str, item_id: str, payload: Any) -> dict[str, Any]:
        if self._is_local:
            bucket = self.database.local_bucket(collection)
            item = bucket.get(item_id)
            if not item:
                raise KeyError(item_id)
            updates = payload.model_dump(exclude_unset=True, mode="json")
            updates["updated_at"] = _now_iso()
            item.update(updates)
            self.database.save_local_store()
            return _clean(item)  # type: ignore[return-value]

        updates = payload.model_dump(exclude_unset=True, mode="json")
        updates["updated_at"] = _now()
        try:
            item = await self.database.collection(collection).find_one_and_update({"_id": item_id}, {"$set": updates}, return_document=ReturnDocument.AFTER)
        except PyMongoError as exc:
            raise DatabaseError(f"Could not update {collection} item.") from exc
        if not item:
            raise KeyError(item_id)
        return _clean(item)  # type: ignore[return-value]

    async def _delete(self, collection: str, item_id: str) -> None:
        if self._is_local:
            bucket = self.database.local_bucket(collection)
            if item_id not in bucket:
                raise KeyError(item_id)
            del bucket[item_id]
            self.database.save_local_store()
            return

        try:
            result = await self.database.collection(collection).delete_one({"_id": item_id})
        except PyMongoError as exc:
            raise DatabaseError(f"Could not delete {collection} item.") from exc
        if not result.deleted_count:
            raise KeyError(item_id)
