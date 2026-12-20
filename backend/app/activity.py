"""Activity feed shown to the manager."""
from sqlalchemy.orm import Session

from app.models import Activity


def log_activity(db: Session, kind: str, text: str) -> None:
    """kind: new_member | attendance | video | photo | announcement | members"""
    db.add(Activity(kind=kind, text=text))
