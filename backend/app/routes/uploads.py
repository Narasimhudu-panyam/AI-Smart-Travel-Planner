from fastapi import APIRouter, Depends, File, UploadFile

from app.config import Settings, get_settings
from app.models import UploadResponse
from app.services.uploads import upload_to_cloudinary

router = APIRouter(prefix="/api/uploads", tags=["Uploads"])


@router.post("", response_model=UploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    current_settings: Settings = Depends(get_settings),
):
    return await upload_to_cloudinary(file, current_settings)
