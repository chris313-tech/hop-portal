from app.models import Activity
from tests.conftest import auth


def post(client, t, title="Carol service", body="Thursday 6 PM"):
    return client.post("/announcements", headers=auth(t), json={"title": title, "body": body})


def test_post_list_unread_and_read(client, db, make_user):
    _, at = make_user(role="admin", full_name="Elder Boateng")
    _, mt = make_user()
    post(client, at, title="First")
    post(client, at, title="Second")
    assert db.query(Activity).filter_by(kind="announcement").count() == 2
    rows = client.get("/announcements", headers=auth(mt)).json()
    assert [a["title"] for a in rows] == ["Second", "First"]
    assert rows[0]["author"] == "Elder Boateng" and rows[0]["read"] is False
    assert client.get("/announcements/unread-count", headers=auth(mt)).json() == {"count": 2}
    assert client.post("/announcements/read", headers=auth(mt)).status_code == 204
    assert client.get("/announcements/unread-count", headers=auth(mt)).json() == {"count": 0}
    assert all(a["read"] for a in client.get("/announcements", headers=auth(mt)).json())
    post(client, at, title="Third")
    assert client.get("/announcements/unread-count", headers=auth(mt)).json() == {"count": 1}


def test_member_cannot_post(client, make_user):
    _, t = make_user()
    assert post(client, t).status_code == 403


def test_admin_deletes(client, make_user):
    _, at = make_user(role="admin")
    a = post(client, at).json()
    assert client.delete(f"/announcements/{a['id']}", headers=auth(at)).status_code == 204
    assert client.get("/announcements", headers=auth(at)).json() == []
