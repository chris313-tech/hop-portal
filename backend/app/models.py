"""Database tables."""
from datetime import UTC, date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def utcnow() -> datetime:
    """Naive UTC 'now' (all stored datetimes are naive UTC)."""
    return datetime.now(UTC).replace(tzinfo=None)


class SoftDelete:
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=None)


def soft_delete(obj: SoftDelete) -> None:
    obj.deleted_at = utcnow()


class User(SoftDelete, Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    gender: Mapped[str] = mapped_column(String(10))  # "male" | "female"
    role: Mapped[str] = mapped_column(String(10), default="member")  # member | admin | manager
    pin_hash: Mapped[str] = mapped_column(String(100))
    photo_path: Mapped[str | None] = mapped_column(String(200), nullable=True)
    failed_pins: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Setting(Base):
    __tablename__ = "settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    church_lat: Mapped[float] = mapped_column(Float, default=0.0)
    church_lng: Mapped[float] = mapped_column(Float, default=0.0)
    radius_m: Mapped[int] = mapped_column(Integer, default=150)
    start_time: Mapped[str] = mapped_column(String(5), default="08:00")
    end_time: Mapped[str] = mapped_column(String(5), default="13:00")


class Checkin(Base):
    __tablename__ = "checkins"
    __table_args__ = (UniqueConstraint("user_id", "sunday"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    sunday: Mapped[date] = mapped_column(Date, index=True)
    checked_in_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    distance_m: Mapped[float] = mapped_column(Float)
    gender: Mapped[str] = mapped_column(String(10))


class BlockedCheckin(Base):
    __tablename__ = "blocked_checkins"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    sunday: Mapped[date | None] = mapped_column(Date, nullable=True)
    code: Mapped[str] = mapped_column(String(20))
    distance_m: Mapped[float | None] = mapped_column(Float, nullable=True)


class Video(SoftDelete, Base):
    __tablename__ = "videos"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    service_date: Mapped[date] = mapped_column(Date)
    preacher: Mapped[str] = mapped_column(String(120), default="")
    youtube_id: Mapped[str] = mapped_column(String(11))
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Photo(SoftDelete, Base):
    """A church picture uploaded by an elder; the file lives in uploads/photos/."""
    __tablename__ = "photos"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    caption: Mapped[str] = mapped_column(String(200), default="")
    file_name: Mapped[str] = mapped_column(String(64))
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Announcement(SoftDelete, Base):
    __tablename__ = "announcements"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    audio_file: Mapped[str | None] = mapped_column(String(64), nullable=True, default=None)  # uploads/voice/<name>
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class AnnouncementRead(Base):
    __tablename__ = "announcement_reads"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    last_read_at: Mapped[datetime] = mapped_column(DateTime)


class Activity(Base):
    __tablename__ = "activity"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(String(20), index=True)
    text: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
