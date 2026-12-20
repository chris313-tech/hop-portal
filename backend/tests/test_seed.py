from app.models import User
from app.seed import ensure_manager


def test_seed_is_idempotent(db):
    ensure_manager(db, phone="0200000001", pin="2468", name="Church Manager")
    ensure_manager(db, phone="0200000001", pin="2468", name="Church Manager")
    users = db.query(User).all()
    assert len(users) == 1
    assert users[0].role == "manager" and users[0].phone == "+233200000001"


def test_seed_skips_when_manager_exists(db):
    ensure_manager(db, phone="0200000001", pin="2468", name="A")
    assert ensure_manager(db, phone="0200000002", pin="2468", name="B") is False
    assert db.query(User).count() == 1
