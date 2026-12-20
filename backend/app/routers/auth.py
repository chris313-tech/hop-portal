"""Sign up, sign in, current user."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.activity import log_activity
from app.db import get_db
from app.deps import get_current_user
from app.models import User, utcnow
from app.phone import normalize_phone
from app.schemas import AuthOut, LoginIn, SignupIn, UserOut
from app.security import create_token, hash_pin, verify_pin
from app.serialize import user_out

router = APIRouter(prefix="/auth", tags=["auth"])

MAX_TRIES = 5
LOCK_MINUTES = 15


def _phone_or_422(raw: str) -> str:
    try:
        return normalize_phone(raw)
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.post("/signup", response_model=AuthOut, status_code=201)
def signup(data: SignupIn, db: Session = Depends(get_db)):
    phone = _phone_or_422(data.phone)
    if db.scalar(select(User).where(User.phone == phone)):
        raise HTTPException(409, "An account with this phone number already exists")
    user = User(full_name=data.full_name.strip(), phone=phone, gender=data.gender, pin_hash=hash_pin(data.pin))
    db.add(user)
    log_activity(db, "new_member", f"{user.full_name} created an account")
    db.commit()
    return AuthOut(token=create_token(user.id), user=user_out(user))


@router.post("/login", response_model=AuthOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    try:
        phone = normalize_phone(data.phone)
    except ValueError:
        raise HTTPException(401, "Wrong phone number or PIN")
    user = db.scalar(select(User).where(User.phone == phone, User.deleted_at.is_(None)))
    if user is None:
        raise HTTPException(401, "Wrong phone number or PIN")
    now = utcnow()
    if user.locked_until and user.locked_until > now:
        raise HTTPException(423, "Too many wrong PINs. Try again in 15 minutes.")
    if not verify_pin(data.pin, user.pin_hash):
        user.failed_pins += 1
        if user.failed_pins >= MAX_TRIES:
            user.locked_until = now + timedelta(minutes=LOCK_MINUTES)
            user.failed_pins = 0
        db.commit()
        raise HTTPException(401, "Wrong phone number or PIN")
    user.failed_pins = 0
    user.locked_until = None
    db.commit()
    return AuthOut(token=create_token(user.id), user=user_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_out(user)
