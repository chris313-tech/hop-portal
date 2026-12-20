"""PIN hashing and sign-in tokens."""
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings

ALGO = "HS256"


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(pin.encode(), bcrypt.gensalt()).decode()


def verify_pin(pin: str, hashed: str) -> bool:
    return bcrypt.checkpw(pin.encode(), hashed.encode())


def create_token(user_id: int) -> str:
    exp = datetime.now(UTC) + timedelta(minutes=settings.jwt_minutes)
    return jwt.encode({"sub": str(user_id), "exp": exp}, settings.jwt_secret, algorithm=ALGO)


def decode_token(token: str) -> int:
    """Return the user id, or raise jwt.PyJWTError."""
    data = jwt.decode(token, settings.jwt_secret, algorithms=[ALGO])
    return int(data["sub"])
