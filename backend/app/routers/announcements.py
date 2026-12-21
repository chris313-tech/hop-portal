"""Announcements, shown to members as messages. An elder can also post a voice message
(a recording), for members who cannot read; the sound file is kept in uploads/voice/."""
import os
import uuid

from fastapi import APIRouter, Depends, Form, HTTPException, Response, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.config import settings
from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import Announcement, AnnouncementRead, User, soft_delete, utcnow
from app.schemas import AnnouncementIn, AnnouncementOut

router = APIRouter(prefix="/announcements", tags=["announcements"])

VOICE_FOLDER = "voice"
MAX_VOICE_BYTES = 25 * 1024 * 1024  # about 25 minutes of phone recording
# Recording type -> file ending. Phones record webm (Android) or mp4 (iPhone).
VOICE_TYPES = {
    "audio/webm": ".webm", "video/webm": ".webm", "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/m4a": ".m4a",
    "audio/aac": ".aac", "audio/mpeg": ".mp3", "audio/mp3": ".mp3", "audio/ogg": ".ogg", "audio/wav": ".wav",
    "audio/x-wav": ".wav", "video/mp4": ".m4a",
}


def ann_out(a: Announcement, author: str, read: bool) -> AnnouncementOut:
    return AnnouncementOut(id=a.id, title=a.title, body=a.body, author=author, created_at=a.created_at, read=read,
                           audio_url=f"/uploads/{VOICE_FOLDER}/{a.audio_file}" if a.audio_file else None)


def _last_read(db: Session, user: User):
    r = db.get(AnnouncementRead, user.id)
    return r.last_read_at if r else None


def _active():
    return select(Announcement).where(Announcement.deleted_at.is_(None))


@router.get("", response_model=list[AnnouncementOut])
def list_announcements(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    last = _last_read(db, user)
    rows = db.execute(
        _active().add_columns(User.full_name).join(User, User.id == Announcement.created_by)
        .order_by(Announcement.created_at.desc(), Announcement.id.desc())
    ).all()
    return [ann_out(a, name, last is not None and a.created_at <= last) for a, name in rows]


@router.get("/unread-count")
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    last = _last_read(db, user)
    stmt = select(func.count()).select_from(_active().subquery())
    if last is not None:
        stmt = select(func.count()).select_from(_active().where(Announcement.created_at > last).subquery())
    return {"count": db.scalar(stmt)}


@router.post("/read", status_code=204)
def mark_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = db.get(AnnouncementRead, user.id)
    if r is None:
        db.add(AnnouncementRead(user_id=user.id, last_read_at=utcnow()))
    else:
        r.last_read_at = utcnow()
    db.commit()
    return Response(status_code=204)


@router.post("", response_model=AnnouncementOut, status_code=201)
def post_announcement(data: AnnouncementIn, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    a = Announcement(title=data.title.strip(), body=data.body.strip(), created_by=user.id)
    db.add(a)
    log_activity(db, "announcement", f"{user.full_name} posted “{a.title}”")
    db.commit()
    return ann_out(a, user.full_name, False)


@router.post("/voice", response_model=AnnouncementOut, status_code=201)
async def post_voice(file: UploadFile, title: str = Form(""), user: User = Depends(require_role("admin", "manager")),
                     db: Session = Depends(get_db)):
    ctype = (file.content_type or "").split(";")[0].strip().lower()
    ext = VOICE_TYPES.get(ctype)
    if ext is None:
        raise HTTPException(400, "Please record a voice message or choose a sound file")
    raw = await file.read()
    if not raw:
        raise HTTPException(400, "The recording is empty. Please record again.")
    if len(raw) > MAX_VOICE_BYTES:
        raise HTTPException(400, "The recording is too long (max 25 MB)")
    folder = os.path.join(settings.uploads_dir, VOICE_FOLDER)
    os.makedirs(folder, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    with open(os.path.join(folder, name), "wb") as f:
        f.write(raw)
    a = Announcement(title=title.strip()[:200] or "Voice message", body="", audio_file=name, created_by=user.id)
    db.add(a)
    log_activity(db, "announcement", f"{user.full_name} posted a voice message “{a.title}”")
    db.commit()
    return ann_out(a, user.full_name, False)


@router.delete("/{ann_id}", status_code=204)
def delete_announcement(ann_id: int, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    a = db.get(Announcement, ann_id)
    if a is None or a.deleted_at is not None:
        raise HTTPException(404, "Announcement not found")
    soft_delete(a)
    log_activity(db, "announcement", f"{user.full_name} removed “{a.title}”")
    db.commit()
    return Response(status_code=204)
