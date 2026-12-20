"""Church-local time helpers (Africa/Accra by default)."""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.config import settings


def now_local() -> datetime:
    """Current local wall-clock time (naive). Tests monkeypatch this."""
    return datetime.now(ZoneInfo(settings.timezone)).replace(tzinfo=None)


def last_sundays(n: int, today: date) -> list[date]:
    """The n most recent Sundays up to and including today, newest first."""
    latest = today - timedelta(days=(today.weekday() + 1) % 7)  # Monday=0 ... Sunday=6
    return [latest - timedelta(weeks=i) for i in range(n)]
