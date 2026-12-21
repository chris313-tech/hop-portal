"""Request and response shapes."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

Pin = Field(pattern=r"^\d{4}$")


class SignupIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str
    gender: Literal["male", "female"]
    pin: str = Pin


class LoginIn(BaseModel):
    phone: str
    pin: str


class UserOut(BaseModel):
    id: int
    full_name: str
    phone: str
    gender: str
    role: str
    photo_url: str | None
    created_at: datetime


class AuthOut(BaseModel):
    token: str
    user: UserOut


class MemberRow(UserOut):
    attended_8wk: int


class RoleIn(BaseModel):
    role: Literal["member", "admin", "manager"]


class PinIn(BaseModel):
    pin: str = Pin


class ChangePinIn(BaseModel):
    current_pin: str
    new_pin: str = Pin


class SettingsIO(BaseModel):
    church_lat: float = Field(ge=-90, le=90)
    church_lng: float = Field(ge=-180, le=180)
    radius_m: int = Field(ge=20, le=2000)
    start_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

    @model_validator(mode="after")
    def start_before_end(self):
        if self.start_time >= self.end_time:
            raise ValueError("Start time must be before end time")
        return self


class CheckinIn(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    accuracy_m: float = Field(ge=0)


class VideoIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    service_date: date
    preacher: str = Field(default="", max_length=120)
    url: str


class VideoOut(BaseModel):
    id: int
    title: str
    service_date: date
    preacher: str
    youtube_id: str
    thumbnail_url: str
    created_at: datetime


class AnnouncementIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=5000)


class AnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    author: str
    created_at: datetime
    read: bool
    audio_url: str | None = None
