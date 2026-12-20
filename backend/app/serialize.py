"""Turn database rows into response models."""
from app.models import User
from app.schemas import UserOut


def user_out(u: User) -> UserOut:
    return UserOut(
        id=u.id, full_name=u.full_name, phone=u.phone, gender=u.gender, role=u.role,
        photo_url=f"/uploads/{u.photo_path}" if u.photo_path else None, created_at=u.created_at,
    )
