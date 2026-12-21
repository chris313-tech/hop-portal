"""Members: profile photo, list, roles, PIN reset, delete."""
import io
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.config import settings
from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import Checkin, User, soft_delete
from app.schemas import ChangePinIn, MemberRow, PinIn, RoleIn, UserOut
from app.security import hash_pin, verify_pin
from app.serialize import user_out
from app import timeutil
from app.timeutil import last_sundays

router = APIRouter(prefix="/users", tags=["users"])

MAX_PHOTO_BYTES = 10 * 1024 * 1024
PHOTO_SIZE = 512


@router.post("/me/photo", response_model=UserOut)
async def upload_photo(file: UploadFile, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    raw = await file.read()
    if len(raw) > MAX_PHOTO_BYTES:
        raise HTTPException(400, "Photo is too large (max 10 MB)")
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Please choose a photo (JPG or PNG)")
    img = img.convert("RGB")
    img.thumbnail((PHOTO_SIZE, PHOTO_SIZE))
    os.makedirs(settings.uploads_dir, exist_ok=True)
    name = f"{uuid.uuid4().hex}.jpg"
    img.save(os.path.join(settings.uploads_dir, name), "JPEG", quality=85)
    old = user.photo_path
    user.photo_path = name
    db.commit()
    if old:
        try:
            os.remove(os.path.join(settings.uploads_dir, old))
        except OSError:
            pass
    return user_out(user)


@router.post("/me/pin", status_code=204)
def change_my_pin(data: ChangePinIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_pin(data.current_pin, user.pin_hash):
        raise HTTPException(400, "Your current PIN is not correct")
    user.pin_hash = hash_pin(data.new_pin)
    db.commit()
    return Response(status_code=204)


def _get_active(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if u is None or u.deleted_at is not None:
        raise HTTPException(404, "Member not found")
    return u


def _active_managers(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(User).where(User.role == "manager", User.deleted_at.is_(None)))


def _may_manage(actor: User, target: User) -> None:
    """Admins may act only on members; managers on anyone."""
    if actor.role == "admin" and target.role != "member":
        raise HTTPException(403, "Only the manager can do this to an admin or manager")


@router.get("", response_model=list[MemberRow])
def list_users(
    q: str = "", role: str | None = None,
    actor: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db),
):
    stmt = select(User).where(User.deleted_at.is_(None))
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(or_(func.lower(User.full_name).like(like), User.phone.like(f"%{q}%")))
    if role:
        stmt = stmt.where(User.role == role)
    users = db.scalars(stmt.order_by(User.full_name)).all()
    weeks = last_sundays(8, timeutil.now_local().date())
    counts = dict(db.execute(
        select(Checkin.user_id, func.count()).where(Checkin.sunday.in_(weeks)).group_by(Checkin.user_id)
    ).all())
    return [MemberRow(**user_out(u).model_dump(), attended_8wk=counts.get(u.id, 0)) for u in users]


@router.patch("/{user_id}/role", response_model=UserOut)
def change_role(user_id: int, data: RoleIn, actor: User = Depends(require_role("manager")), db: Session = Depends(get_db)):
    target = _get_active(db, user_id)
    if target.role == "manager" and data.role != "manager" and _active_managers(db) <= 1:
        raise HTTPException(400, "The church must keep at least one manager")
    target.role = data.role
    log_activity(db, "members", f"{target.full_name} is now {data.role}")
    db.commit()
    return user_out(target)


@router.post("/{user_id}/reset-pin", status_code=204)
def reset_pin(user_id: int, data: PinIn, actor: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    target = _get_active(db, user_id)
    _may_manage(actor, target)
    target.pin_hash = hash_pin(data.pin)
    target.failed_pins = 0
    target.locked_until = None
    db.commit()
    return Response(status_code=204)


@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, actor: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    target = _get_active(db, user_id)
    if target.id == actor.id:
        raise HTTPException(400, "You cannot delete your own account")
    _may_manage(actor, target)
    if target.role == "manager" and _active_managers(db) <= 1:
        raise HTTPException(400, "The church must keep at least one manager")
    soft_delete(target)
    log_activity(db, "members", f"{actor.full_name} removed {target.full_name}")
    db.commit()
    return Response(status_code=204)
