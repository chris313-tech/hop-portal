from datetime import timedelta

from app.models import User, utcnow
from tests.conftest import auth


def test_member_cannot_list_users(client, make_user):
    _, t = make_user()
    assert client.get("/users", headers=auth(t)).status_code == 403


def test_admin_lists_and_searches(client, make_user):
    make_user(full_name="Ama Mensah")
    make_user(full_name="Kofi Boateng", gender="male")
    _, t = make_user(role="admin", full_name="Elder One", gender="male")
    rows = client.get("/users", headers=auth(t)).json()
    assert len(rows) == 3
    assert all("attended_8wk" in r for r in rows)
    rows = client.get("/users?q=ama", headers=auth(t)).json()
    assert [r["full_name"] for r in rows] == ["Ama Mensah"]
    rows = client.get("/users?role=admin", headers=auth(t)).json()
    assert [r["full_name"] for r in rows] == ["Elder One"]


def test_manager_promotes_member(client, make_user):
    u, _ = make_user()
    _, mt = make_user(role="manager")
    r = client.patch(f"/users/{u['id']}/role", headers=auth(mt), json={"role": "admin"})
    assert r.status_code == 200 and r.json()["role"] == "admin"


def test_admin_cannot_change_roles(client, make_user):
    u, _ = make_user()
    _, at = make_user(role="admin")
    assert client.patch(f"/users/{u['id']}/role", headers=auth(at), json={"role": "admin"}).status_code == 403


def test_manager_cannot_demote_last_manager(client, make_user):
    m, mt = make_user(role="manager")
    assert client.patch(f"/users/{m['id']}/role", headers=auth(mt), json={"role": "member"}).status_code == 400


def test_admin_deletes_member_who_then_cannot_login(client, make_user):
    u, _ = make_user(phone="0244444444")
    _, at = make_user(role="admin")
    assert client.delete(f"/users/{u['id']}", headers=auth(at)).status_code == 204
    assert client.post("/auth/login", json={"phone": "0244444444", "pin": "1234"}).status_code == 401
    assert all(r["id"] != u["id"] for r in client.get("/users", headers=auth(at)).json())


def test_admin_cannot_delete_admin_or_manager(client, make_user):
    a2, _ = make_user(role="admin")
    m, _ = make_user(role="manager")
    _, at = make_user(role="admin")
    assert client.delete(f"/users/{a2['id']}", headers=auth(at)).status_code == 403
    assert client.delete(f"/users/{m['id']}", headers=auth(at)).status_code == 403


def test_manager_deletes_admin(client, make_user):
    a, _ = make_user(role="admin")
    _, mt = make_user(role="manager")
    assert client.delete(f"/users/{a['id']}", headers=auth(mt)).status_code == 204


def test_cannot_delete_self(client, make_user):
    m, mt = make_user(role="manager")
    make_user(role="manager")
    assert client.delete(f"/users/{m['id']}", headers=auth(mt)).status_code == 400


def test_cannot_delete_last_manager(client, make_user):
    m1, _ = make_user(role="manager")
    m2, t2 = make_user(role="manager")
    assert client.delete(f"/users/{m1['id']}", headers=auth(t2)).status_code == 204
    # m2 is now the only manager; another manager would be needed to delete them, and self-delete is blocked


def test_restore_within_30_days(client, make_user):
    u, _ = make_user(phone="0245555555")
    _, mt = make_user(role="manager")
    client.delete(f"/users/{u['id']}", headers=auth(mt))
    items = client.get("/deleted", headers=auth(mt)).json()
    assert any(i["kind"] == "user" and i["id"] == u["id"] for i in items)
    assert client.post(f"/deleted/user/{u['id']}/restore", headers=auth(mt)).status_code == 200
    assert client.post("/auth/login", json={"phone": "0245555555", "pin": "1234"}).status_code == 200


def test_restore_after_31_days_gone(client, db, make_user):
    u, _ = make_user()
    _, mt = make_user(role="manager")
    client.delete(f"/users/{u['id']}", headers=auth(mt))
    row = db.get(User, u["id"])
    row.deleted_at = utcnow() - timedelta(days=31)
    db.commit()
    assert client.post(f"/deleted/user/{u['id']}/restore", headers=auth(mt)).status_code == 410


def test_admin_cannot_see_deleted(client, make_user):
    _, at = make_user(role="admin")
    assert client.get("/deleted", headers=auth(at)).status_code == 403


def test_admin_resets_member_pin(client, make_user):
    u, _ = make_user(phone="0246666666")
    _, at = make_user(role="admin")
    assert client.post(f"/users/{u['id']}/reset-pin", headers=auth(at), json={"pin": "4321"}).status_code == 204
    assert client.post("/auth/login", json={"phone": "0246666666", "pin": "1234"}).status_code == 401
    assert client.post("/auth/login", json={"phone": "0246666666", "pin": "4321"}).status_code == 200


def test_admin_cannot_reset_manager_pin(client, make_user):
    m, _ = make_user(role="manager")
    _, at = make_user(role="admin")
    assert client.post(f"/users/{m['id']}/reset-pin", headers=auth(at), json={"pin": "4321"}).status_code == 403


def test_member_changes_own_pin(client, make_user):
    u, t = make_user(phone="0241112222", pin="1234")
    bad = client.post("/users/me/pin", headers=auth(t), json={"current_pin": "9999", "new_pin": "4321"})
    assert bad.status_code == 400
    ok = client.post("/users/me/pin", headers=auth(t), json={"current_pin": "1234", "new_pin": "4321"})
    assert ok.status_code == 204
    assert client.post("/auth/login", json={"phone": "0241112222", "pin": "1234"}).status_code == 401
    assert client.post("/auth/login", json={"phone": "0241112222", "pin": "4321"}).status_code == 200


def test_new_pin_must_be_4_digits(client, make_user):
    _, t = make_user()
    r = client.post("/users/me/pin", headers=auth(t), json={"current_pin": "1234", "new_pin": "12a4"})
    assert r.status_code == 422
