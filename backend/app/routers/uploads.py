"""Picture uploads (opportunity covers and profile photos).

Files are saved in backend/uploads/ with a random name and served at /uploads/<name>.
"""
import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .. import models
from .auth import get_current_user

router = APIRouter(prefix="/uploads", tags=["Uploads"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_BYTES = 2 * 1024 * 1024  # 2 MB


def detect_image_type(data: bytes) -> str | None:
    """Looks at the first bytes of the file, not at the name the user gave it."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


@router.post("/image", status_code=201)
async def upload_image(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
):
    data = await file.read(MAX_BYTES + 1)

    if len(data) > MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail="The picture is too large. Maximum size is 2 MB."
        )

    extension = detect_image_type(data)

    if extension is None:
        raise HTTPException(
            status_code=415,
            detail="Only JPG, PNG or WEBP pictures are allowed."
        )

    name = f"{secrets.token_hex(16)}.{extension}"
    (UPLOAD_DIR / name).write_bytes(data)

    return {"url": f"/uploads/{name}"}
