import io
import os

from PIL import Image

from app.config import settings
from app.models import Activity
from tests.conftest import auth


def jpeg(w=2400, h=1600):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), (200, 50, 50)).save(buf, "JPEG")
    return buf.getvalue()


def upload(client, t, caption="Choir on Sunday", data=None, name="p.jpg"):
    return client.post("/photos", headers=auth(t), data={"caption": caption},
                       files={"file": (name, data if data is not None else jpeg(), "image/jpeg")})


def test_admin_uploads_photo_stored_and_resized(client, db, make_user):
    _, at = make_user(role="admin", full_name="Elder Boateng")
    r = upload(client, at)
    assert r.status_code == 201
    p = r.json()
    assert p["caption"] == "Choir on Sunday" and p["posted_by"] == "Elder Boateng"
    assert p["url"].startswith("/uploads/photos/")
    path = os.path.join(settings.uploads_dir, p["url"].removeprefix("/uploads/"))
    with Image.open(path) as img:
        assert max(img.size) == 1600
    assert db.query(Activity).filter_by(kind="photo").count() == 1


def test_member_cannot_upload_but_can_list(client, make_user):
    _, at = make_user(role="admin", phone="0200000002")
    _, mt = make_user(phone="0200000003")
    assert upload(client, mt).status_code == 403
    upload(client, at, caption="First")
    upload(client, at, caption="Second")
    r = client.get("/photos", headers=auth(mt))
    assert [p["caption"] for p in r.json()] == ["Second", "First"]


def test_not_an_image_400(client, make_user):
    _, at = make_user(role="admin")
    r = upload(client, at, data=b"hello", name="x.txt")
    assert r.status_code == 400


def test_delete_hides_and_manager_restores(client, make_user):
    _, at = make_user(role="admin", phone="0200000002")
    _, mgr = make_user(role="manager", phone="0200000004")
    pid = upload(client, at).json()["id"]
    assert client.delete(f"/photos/{pid}", headers=auth(at)).status_code == 204
    assert client.get("/photos", headers=auth(at)).json() == []
    items = client.get("/deleted", headers=auth(mgr)).json()
    assert items[0]["kind"] == "photo" and items[0]["label"] == "Choir on Sunday"
    assert client.post(f"/deleted/photo/{pid}/restore", headers=auth(mgr)).status_code == 200
    assert len(client.get("/photos", headers=auth(at)).json()) == 1


def test_member_cannot_delete(client, make_user):
    _, at = make_user(role="admin", phone="0200000002")
    _, mt = make_user(phone="0200000003")
    pid = upload(client, at).json()["id"]
    assert client.delete(f"/photos/{pid}", headers=auth(mt)).status_code == 403
