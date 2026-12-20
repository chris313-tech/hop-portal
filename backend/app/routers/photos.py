"""Church pictures: elders upload, everyone views. Files are kept in uploads/photos/."""
import io
import os
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Form, HTTPException, Response, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.config import settings
from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import Photo, User, soft_delete

router = APIRouter(prefix="/photos", tags=["photos"])

MAX_BYTES = 15 * 1024 * 1024
MAX_SIDE = 1600
FOLDER = "photos"


class PhotoOut(BaseModel):
    id: int
    caption: str
    url: str
    posted_by: str
    created_at: datetime


def photo_out(p: Photo, db: Session) -> PhotoOut:
    author = db.get(User, p.created_by)
    return PhotoOut(id=p.id, caption=p.caption, url=f"/uploads/{FOLDER}/{p.file_name}",
                    posted_by=author.full_name if author else "", created_at=p.created_at)


@router.get("", response_model=list[PhotoOut])
def list_photos(user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Photo).where(Photo.deleted_at.is_(None)).order_by(Photo.created_at.desc(), Photo.id.desc()))
    return [photo_out(p, db) for p in rows]


@router.post("", response_model=PhotoOut, status_code=201)
async def upload_photo(file: UploadFile, caption: str = Form(""), user: User = Depends(require_role("admin", "manager")),
                       db: Session = Depends(get_db)):
    raw = await file.read()
    if len(raw) > MAX_BYTES:
        raise HTTPException(400, "Picture is too large (max 15 MB)")
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Please choose a picture (JPG or PNG)")
    img = ImageOps.exif_transpose(img).convert("RGB")  # phone pictures: keep them the right way up
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    folder = os.path.join(settings.uploads_dir, FOLDER)
    os.makedirs(folder, exist_ok=True)
    name = f"{uuid.uuid4().hex}.jpg"
    img.save(os.path.join(folder, name), "JPEG", quality=85)
    p = Photo(caption=caption.strip()[:200], file_name=name, created_by=user.id)
    db.add(p)
    log_activity(db, "photo", f"{user.full_name} added a picture{f' “{p.caption}”' if p.caption else ''}")
    db.commit()
    return photo_out(p, db)


@router.delete("/{photo_id}", status_code=204)
def delete_photo(photo_id: int, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    p = db.get(Photo, photo_id)
    if p is None or p.deleted_at is not None:
        raise HTTPException(404, "Picture not found")
    soft_delete(p)  # file kept so the manager can restore it within 30 days
    log_activity(db, "photo", f"{user.full_name} removed a picture{f' “{p.caption}”' if p.caption else ''}")
    db.commit()
    return Response(status_code=204)
