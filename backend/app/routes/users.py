from fastapi import APIRouter, status

from app.dependencies import repository
from app.models import UserCreate, UserFavoritesUpdate, UserUpdate

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_user(payload: UserCreate):
    return await repository.create_user(payload)


@router.get("")
async def list_users():
    return await repository.list_users()


@router.get("/profile")
async def get_user_profile(firebase_uid: str):
    return await repository.get_user_profile(firebase_uid)


@router.put("/profile")
async def update_user_profile(firebase_uid: str, payload: UserFavoritesUpdate):
    return await repository.update_user_favorites(firebase_uid, payload)


@router.get("/{user_id}")
async def get_user(user_id: str):
    return await repository.get_user(user_id)


@router.patch("/{user_id}")
async def update_user(user_id: str, payload: UserUpdate):
    return await repository.update_user(user_id, payload)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: str):
    await repository.delete_user(user_id)
