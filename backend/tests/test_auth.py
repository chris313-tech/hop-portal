import io
from datetime import timedelta

from PIL import Image

from app.models import Activity, User, utcnow
from tests.conftest import auth

SIGNUP = {"full_name": "Ama Mensah", "phone": "024 123 4567", "gender": "female", "pin": "1234"}


def test_signup_returns_token_and_member(client):
    r = client.post("/auth/signup", json=SIGNUP)
    assert r.status_code == 201
    body = r.json()
    assert body["token"]
    assert body["user"]["role"] == "member"
    assert body["user"]["phone"] == "+233241234567"
    assert body["user"]["photo_url"] is None


def test_signup_duplicate_phone_other_format(client):
    client.post("/auth/signup", json=SIGNUP)
    r = client.post("/auth/signup", json={**SIGNUP, "phone": "+233241234567"})
    assert r.status_code == 409


def test_signup_pin_must_be_4_digits(client):
    assert client.post("/auth/signup", json={**SIGNUP, "pin": "12a4"}).status_code == 422
    assert client.post("/auth/signup", json={**SIGNUP, "pin": "12345"}).status_code == 422


def test_signup_requires_gender(client):
    data = {k: v for k, v in SIGNUP.items() if k != "gender"}
    assert client.post("/auth/signup", json=data).status_code == 422
    assert client.post("/auth/signup", json={**SIGNUP, "gender": "other"}).status_code == 422


def test_signup_logs_activity(client, db):
    client.post("/auth/signup", json=SIGNUP)
    acts = db.query(Activity).all()
    assert [a.kind for a in acts] == ["new_member"]
    assert "Ama Mensah" in acts[0].text


def test_login_ok_and_me(client):
    client.post("/auth/signup", json=SIGNUP)
    r = client.post("/auth/login", json={"phone": "0241234567", "pin": "1234"})
    assert r.status_code == 200
    me = client.get("/auth/me", headers=auth(r.json()["token"]))
    assert me.status_code == 200
    assert me.json()["full_name"] == "Ama Mensah"


def test_login_wrong_pin_401(client):
    client.post("/auth/signup", json=SIGNUP)
    assert client.post("/auth/login", json={"phone": "0241234567", "pin": "9999"}).status_code == 401


def test_login_unknown_phone_401(client):
    assert client.post("/auth/login", json={"phone": "0241234567", "pin": "1234"}).status_code == 401


def test_lockout_after_5_wrong_pins(client, db):
    client.post("/auth/signup", json=SIGNUP)
    for _ in range(5):
        client.post("/auth/login", json={"phone": "0241234567", "pin": "0000"})
    r = client.post("/auth/login", json={"phone": "0241234567", "pin": "1234"})
    assert r.status_code == 423
    # time passes
    u = db.query(User).one()
    u.locked_until = utcnow() - timedelta(seconds=1)
    db.commit()
    r = client.post("/auth/login", json={"phone": "0241234567", "pin": "1234"})
    assert r.status_code == 200
    db.refresh(u)
    assert u.failed_pins == 0


def test_me_without_token_401(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers=auth("garbage")).status_code == 401


def _png(w, h):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), (200, 30, 30)).save(buf, "PNG")
    return buf.getvalue()


def test_photo_upload_resizes(client, make_user):
    from app.config import settings
    _, token = make_user()
    r = client.post("/users/me/photo", headers=auth(token), files={"file": ("me.png", _png(1200, 800), "image/png")})
    assert r.status_code == 200
    url = r.json()["photo_url"]
    assert url.startswith("/uploads/")
    import os
    path = os.path.join(settings.uploads_dir, url.split("/uploads/")[1])
    with Image.open(path) as im:
        assert max(im.size) == 512


def test_photo_upload_rejects_non_image(client, make_user):
    _, token = make_user()
    r = client.post("/users/me/photo", headers=auth(token), files={"file": ("x.txt", b"hello", "text/plain")})
    assert r.status_code == 400
