from app.models import Activity
from tests.conftest import auth

URL = "https://youtu.be/dQw4w9WgXcQ"


def post(client, t, title="Walking in Faith", date="2026-12-13", url=URL):
    return client.post("/videos", headers=auth(t), json={"title": title, "service_date": date, "preacher": "Pastor", "url": url})


def test_admin_posts_video(client, db, make_user):
    _, at = make_user(role="admin")
    r = post(client, at)
    assert r.status_code == 201
    v = r.json()
    assert v["youtube_id"] == "dQw4w9WgXcQ"
    assert v["thumbnail_url"] == "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    assert db.query(Activity).filter_by(kind="video").count() == 1


def test_bad_link_422(client, make_user):
    _, at = make_user(role="admin")
    r = post(client, at, url="https://vimeo.com/1")
    assert r.status_code == 422
    assert "YouTube" in r.json()["detail"]


def test_member_cannot_post(client, make_user):
    _, t = make_user()
    assert post(client, t).status_code == 403


def test_list_newest_service_first_and_delete(client, make_user):
    _, at = make_user(role="admin")
    post(client, at, title="Old", date="2026-11-01")
    new = post(client, at, title="New", date="2026-12-13").json()
    _, mt = make_user()
    assert [v["title"] for v in client.get("/videos", headers=auth(mt)).json()] == ["New", "Old"]
    assert client.delete(f"/videos/{new['id']}", headers=auth(at)).status_code == 204
    assert [v["title"] for v in client.get("/videos", headers=auth(mt)).json()] == ["Old"]


def test_member_cannot_delete_video(client, make_user):
    _, at = make_user(role="admin")
    v = post(client, at).json()
    _, t = make_user()
    assert client.delete(f"/videos/{v['id']}", headers=auth(t)).status_code == 403
