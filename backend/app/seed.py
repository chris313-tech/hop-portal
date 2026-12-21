"""Create the first manager account.

Usage (from the backend folder):  python -m app.seed
Reads MANAGER_PHONE, MANAGER_PIN and MANAGER_NAME from the environment or .env.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import Base, SessionLocal, engine, ensure_columns
from app.models import User
from app.phone import normalize_phone
from app.security import hash_pin


def ensure_manager(db: Session, phone: str, pin: str, name: str, gender: str = "male") -> bool:
    """Create a manager unless one already exists. Returns True if created."""
    if db.scalar(select(User).where(User.role == "manager", User.deleted_at.is_(None))):
        return False
    if not (pin.isdigit() and len(pin) == 4):
        raise ValueError("MANAGER_PIN must be 4 digits")
    db.add(User(full_name=name, phone=normalize_phone(phone), gender=gender, role="manager", pin_hash=hash_pin(pin)))
    db.commit()
    return True


def main() -> None:
    if not settings.manager_phone or not settings.manager_pin:
        raise SystemExit("Set MANAGER_PHONE and MANAGER_PIN in backend/.env first.")
    Base.metadata.create_all(engine)
    ensure_columns(engine)
    with SessionLocal() as db:
        created = ensure_manager(db, settings.manager_phone, settings.manager_pin, settings.manager_name)
    print("Manager account created." if created else "A manager already exists; nothing changed.")


if __name__ == "__main__":
    main()
