"""Manager's bin: list and restore removed members, videos, photos and announcements (30 days)."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_role
from app.models import Announcement, Photo, User, Video, utcnow

router = APIRouter(prefix="/deleted", tags=["deleted"])

KEEP_DAYS = 30
KINDS = {"user": User, "video": Video, "announcement": Announcement, "photo": Photo}


def _label(kind: str, obj) -> str:
    if kind == "user":
        return obj.full_name
    if kind == "photo":
        return obj.caption or f"Photo {obj.id}"
    return obj.title


@router.get("")
def list_deleted(actor=Depends(require_role("manager")), db: Session = Depends(get_db)):
    cutoff = utcnow() - timedelta(days=KEEP_DAYS)
    items = []
    for kind, model in KINDS.items():
        rows = db.scalars(select(model).where(model.deleted_at.is_not(None), model.deleted_at > cutoff)).all()
        for r in rows:
            items.append({
                "kind": kind, "id": r.id, "label": _label(kind, r), "deleted_at": r.deleted_at,
                "restore_until": r.deleted_at + timedelta(days=KEEP_DAYS),
            })
    items.sort(key=lambda i: i["deleted_at"], reverse=True)
    return items


@router.post("/{kind}/{item_id}/restore")
def restore(kind: str, item_id: int, actor=Depends(require_role("manager")), db: Session = Depends(get_db)):
    model = KINDS.get(kind)
    if model is None:
        raise HTTPException(404, "Unknown item type")
    obj = db.get(model, item_id)
    if obj is None or obj.deleted_at is None:
        raise HTTPException(404, "Item not found")
    if obj.deleted_at <= utcnow() - timedelta(days=KEEP_DAYS):
        raise HTTPException(410, "This was removed more than 30 days ago and cannot be restored")
    obj.deleted_at = None
    db.commit()
    return {"kind": kind, "id": item_id, "restored": True}
