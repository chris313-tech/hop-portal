"""Service videos (YouTube links)."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import User, Video, soft_delete
from app.schemas import VideoIn, VideoOut
from app.youtube import parse_youtube_id

router = APIRouter(prefix="/videos", tags=["videos"])


def video_out(v: Video) -> VideoOut:
    return VideoOut(id=v.id, title=v.title, service_date=v.service_date, preacher=v.preacher, youtube_id=v.youtube_id,
                    thumbnail_url=f"https://i.ytimg.com/vi/{v.youtube_id}/hqdefault.jpg", created_at=v.created_at)


@router.get("", response_model=list[VideoOut])
def list_videos(user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Video).where(Video.deleted_at.is_(None)).order_by(Video.service_date.desc(), Video.id.desc()))
    return [video_out(v) for v in rows]


@router.post("", response_model=VideoOut, status_code=201)
def add_video(data: VideoIn, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    try:
        yid = parse_youtube_id(data.url)
    except ValueError as e:
        raise HTTPException(422, f"{e}. Example: https://youtu.be/abc123XYZ_0")
    v = Video(title=data.title.strip(), service_date=data.service_date, preacher=data.preacher.strip(),
              youtube_id=yid, created_by=user.id)
    db.add(v)
    log_activity(db, "video", f"{user.full_name} added the video “{v.title}”")
    db.commit()
    return video_out(v)


@router.delete("/{video_id}", status_code=204)
def delete_video(video_id: int, user: User = Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    v = db.get(Video, video_id)
    if v is None or v.deleted_at is not None:
        raise HTTPException(404, "Video not found")
    soft_delete(v)
    log_activity(db, "video", f"{user.full_name} removed the video “{v.title}”")
    db.commit()
    return Response(status_code=204)
