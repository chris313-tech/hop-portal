"""Announcements, shown to members as messages."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import Announcement, AnnouncementRead, User, soft_delete, utcnow
from app.schemas import AnnouncementIn, AnnouncementOut

router = APIRouter(prefix="/announcements", tags=["announcements"])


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
    return [AnnouncementOut(id=a.id, title=a.title, body=a.body, author=name, created_at=a.created_at,
                            read=last is not None and a.created_at <= last) for a, name in rows]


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
    return AnnouncementOut(id=a.id, title=a.title, body=a.body, author=user.full_name, created_at=a.created_at, read=False)


@router.delete("/{ann_id}", status_code=204)
def delete_announcement(ann_id: int, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    a = db.get(Announcement, ann_id)
    if a is None or a.deleted_at is not None:
        raise HTTPException(404, "Announcement not found")
    soft_delete(a)
    log_activity(db, "announcement", f"{user.full_name} removed “{a.title}”")
    db.commit()
    return Response(status_code=204)
