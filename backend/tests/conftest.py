import itertools

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app

_phones = itertools.count(241000001)


@pytest.fixture
def engine(tmp_path, monkeypatch):
    from app import config
    monkeypatch.setattr(config.settings, "uploads_dir", str(tmp_path / "uploads"))
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    return eng


@pytest.fixture
def db(engine):
    Session = sessionmaker(bind=engine, expire_on_commit=False)
    s = Session()
    yield s
    s.close()


@pytest.fixture
def client(engine):
    Session = sessionmaker(bind=engine, expire_on_commit=False)

    def override():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def make_user(client, db):
    """Create a user through the API, then set its role directly. Returns (user_json, token)."""
    from app.models import User

    def _make(role="member", gender="female", phone=None, pin="1234", full_name="Test Person"):
        phone = phone or f"0{next(_phones)}"
        r = client.post("/auth/signup", json={"full_name": full_name, "phone": phone, "gender": gender, "pin": pin})
        assert r.status_code == 201, r.text
        data = r.json()
        if role != "member":
            u = db.get(User, data["user"]["id"])
            u.role = role
            db.commit()
            data["user"]["role"] = role
        return data["user"], data["token"]

    return _make


def auth(token):
    return {"Authorization": f"Bearer {token}"}
