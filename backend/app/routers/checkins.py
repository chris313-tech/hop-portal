"""Sunday check-in with a server-side location check."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import timeutil
from app.activity import log_activity
from app.db import get_db
from app.deps import get_current_user, require_role
from app.geo import haversine_m
from app.models import BlockedCheckin, Checkin, User, utcnow
from app.routers.settings import get_settings_row
from app.schemas import CheckinIn
from app.timeutil import last_sundays

router = APIRouter(prefix="/checkins", tags=["checkins"])

MAX_ACCURACY_M = 100

MESSAGES = {
    "not_configured": "The church location has not been set yet. Please tell the manager.",
    "not_sunday": "Check-in is only open on Sundays.",
    "outside_hours": "Check-in is closed right now.",
    "poor_accuracy": "Your location is not clear. Step outside or near a door, then try again.",
    "too_far": "You are not at church. Come to church, then press Present again.",
}

BLOCK_REASONS = {
    "not_configured": "church location not set",
    "not_sunday": "not Sunday",
    "outside_hours": "outside check-in hours",
    "poor_accuracy": "location not clear",
}


def _refuse(db: Session, user: User, code: str, sunday=None, distance=None):
    db.add(BlockedCheckin(user_id=user.id, code=code, sunday=sunday, distance_m=distance))
    why = f"too far ({round(distance)} m)" if code == "too_far" else BLOCK_REASONS[code]
    log_activity(db, "attendance", f"{user.full_name} was refused: {why}")
    db.commit()
    detail = {"code": code, "message": MESSAGES[code]}
    if distance is not None:
        detail["distance_m"] = distance
    raise HTTPException(422, detail)


@router.post("", status_code=201)
def check_in(data: CheckinIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = get_settings_row(db)
    now = timeutil.now_local()
    today = now.date()
    if s.church_lat == 0 and s.church_lng == 0:
        _refuse(db, user, "not_configured")
    if today.weekday() != 6:
        _refuse(db, user, "not_sunday")
    if not (s.start_time <= now.strftime("%H:%M") < s.end_time):
        _refuse(db, user, "outside_hours", sunday=today)
    existing = db.scalar(select(Checkin).where(Checkin.user_id == user.id, Checkin.sunday == today))
    if existing:
        return JSONResponse({"status": "already", "checked_in_at": existing.checked_in_at.isoformat(),
                             "distance_m": existing.distance_m}, status_code=200)
    if data.accuracy_m > MAX_ACCURACY_M:
        _refuse(db, user, "poor_accuracy", sunday=today)
    distance = round(haversine_m(data.lat, data.lng, s.church_lat, s.church_lng), 1)
    if distance > s.radius_m:
        _refuse(db, user, "too_far", sunday=today, distance=distance)
    c = Checkin(user_id=user.id, sunday=today, checked_in_at=utcnow(), distance_m=distance, gender=user.gender)
    db.add(c)
    log_activity(db, "attendance", f"{user.full_name} pressed Present ({round(distance)} m from church)")
    db.commit()
    return {"status": "present", "checked_in_at": c.checked_in_at.isoformat(), "distance_m": distance}


@router.get("/me")
def my_attendance(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    weeks = last_sundays(8, timeutil.now_local().date())
    present = set(db.scalars(select(Checkin.sunday).where(Checkin.user_id == user.id, Checkin.sunday.in_(weeks))))
    rows = [{"date": w.isoformat(), "present": w in present} for w in weeks]
    return {"attended": len(present), "total": len(weeks), "weeks": rows}


@router.get("/today")
def today_attendance(actor=Depends(require_role("admin", "manager")), db: Session = Depends(get_db)):
    today = timeutil.now_local().date()
    rows = db.execute(
        select(Checkin, User).join(User, User.id == Checkin.user_id)
        .where(Checkin.sunday == today).order_by(Checkin.checked_in_at.desc(), Checkin.id.desc())
    ).all()
    groups = {"male": [], "female": []}
    for c, u in rows:
        groups.setdefault(c.gender, []).append({
            "user_id": u.id, "full_name": u.full_name,
            "photo_url": f"/uploads/{u.photo_path}" if u.photo_path else None,
            "checked_in_at": c.checked_in_at.isoformat(), "distance_m": c.distance_m,
        })
    return {"date": today.isoformat(), "males": groups["male"], "females": groups["female"],
            "male_count": len(groups["male"]), "female_count": len(groups["female"]), "total": len(rows)}
