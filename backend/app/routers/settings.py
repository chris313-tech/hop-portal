"""Church settings: location, check-in radius and hours."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user, require_role
from app.models import Setting
from app.schemas import SettingsIO

router = APIRouter(prefix="/settings", tags=["settings"])


def get_settings_row(db: Session) -> Setting:
    row = db.get(Setting, 1)
    if row is None:
        row = Setting(id=1, church_lat=0.0, church_lng=0.0, radius_m=150, start_time="08:00", end_time="13:00")
        db.add(row)
        db.commit()
    return row


def _out(row: Setting) -> SettingsIO:
    return SettingsIO(church_lat=row.church_lat, church_lng=row.church_lng, radius_m=row.radius_m,
                      start_time=row.start_time, end_time=row.end_time)


@router.get("", response_model=SettingsIO)
def read_settings(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(get_settings_row(db))


@router.put("", response_model=SettingsIO)
def update_settings(data: SettingsIO, user=Depends(require_role("manager")), db: Session = Depends(get_db)):
    row = get_settings_row(db)
    for k, v in data.model_dump().items():
        setattr(row, k, v)
    db.commit()
    return _out(row)
