import math
from datetime import datetime

import pytest

from app import timeutil
from app.geo import EARTH_RADIUS_M
from app.models import Activity, BlockedCheckin, Checkin, Setting
from tests.conftest import auth

LAT, LNG = 5.6037, -0.1870
SUNDAY_9 = datetime(2026, 12, 20, 9, 0)


def north(metres):
    return LAT + math.degrees(metres / EARTH_RADIUS_M)


@pytest.fixture
def church(db):
    db.add(Setting(id=1, church_lat=LAT, church_lng=LNG, radius_m=150, start_time="08:00", end_time="13:00"))
    db.commit()


@pytest.fixture
def at_time(monkeypatch):
    def _set(dt):
        monkeypatch.setattr(timeutil, "now_local", lambda: dt)
    _set(SUNDAY_9)
    return _set


def press(client, token, lat=LAT, lng=LNG, acc=10):
    return client.post("/checkins", headers=auth(token), json={"lat": lat, "lng": lng, "accuracy_m": acc})


def test_present_at_church_stores_gender(client, db, church, at_time, make_user):
    _, t = make_user(gender="male")
    r = press(client, t)
    assert r.status_code == 201
    assert r.json()["status"] == "present"
    c = db.query(Checkin).one()
    assert c.gender == "male" and c.distance_m == 0 and str(c.sunday) == "2026-12-20"


def test_second_press_is_already(client, church, at_time, make_user):
    _, t = make_user()
    press(client, t)
    r = press(client, t)
    assert r.status_code == 200 and r.json()["status"] == "already"


def test_too_far_is_blocked_and_logged(client, db, church, at_time, make_user):
    _, t = make_user()
    r = press(client, t, lat=north(151))
    assert r.status_code == 422
    d = r.json()["detail"]
    assert d["code"] == "too_far" and 150 < d["distance_m"] < 152
    b = db.query(BlockedCheckin).one()
    assert b.code == "too_far"


def test_exactly_on_radius_is_allowed(client, church, at_time, make_user):
    _, t = make_user()
    assert press(client, t, lat=north(150)).status_code == 201


@pytest.mark.parametrize("acc,code", [(100, 201), (100.1, 422)])
def test_accuracy_limit(client, church, at_time, make_user, acc, code):
    _, t = make_user()
    r = press(client, t, acc=acc)
    assert r.status_code == code
    if code == 422:
        assert r.json()["detail"]["code"] == "poor_accuracy"


def test_saturday_not_sunday(client, church, at_time, make_user):
    at_time(datetime(2026, 12, 19, 9, 0))
    _, t = make_user()
    r = press(client, t)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "not_sunday"


@pytest.mark.parametrize("hh,mm,ok", [(7, 59, False), (8, 0, True), (12, 59, True), (13, 0, False)])
def test_hours(client, church, at_time, make_user, hh, mm, ok):
    at_time(datetime(2026, 12, 20, hh, mm))
    _, t = make_user()
    r = press(client, t)
    if ok:
        assert r.status_code == 201
    else:
        assert r.status_code == 422 and r.json()["detail"]["code"] == "outside_hours"


def test_church_location_not_set(client, at_time, make_user):
    _, t = make_user()
    r = press(client, t)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "not_configured"


def test_my_attendance_8_weeks(client, db, church, at_time, make_user):
    u, t = make_user()
    press(client, t)
    r = client.get("/checkins/me", headers=auth(t)).json()
    assert r["total"] == 8 and r["attended"] == 1
    assert r["weeks"][0] == {"date": "2026-12-20", "present": True}
    assert r["weeks"][1]["present"] is False


def test_today_split_by_gender(client, church, at_time, make_user):
    _, t1 = make_user(gender="male", full_name="Kofi")
    _, t2 = make_user(gender="female", full_name="Ama")
    _, t3 = make_user(gender="female", full_name="Esi")
    for t in (t1, t2, t3):
        press(client, t)
    _, at = make_user(role="admin")
    r = client.get("/checkins/today", headers=auth(at)).json()
    assert r["male_count"] == 1 and r["female_count"] == 2 and r["total"] == 3
    assert [p["full_name"] for p in r["females"]] == ["Esi", "Ama"]  # latest first
    assert "distance_m" in r["males"][0] and "checked_in_at" in r["males"][0]


def test_member_cannot_see_today(client, church, at_time, make_user):
    _, t = make_user()
    assert client.get("/checkins/today", headers=auth(t)).status_code == 403


def test_settings_read_and_manager_update(client, make_user):
    _, t = make_user()
    s = client.get("/settings", headers=auth(t)).json()
    assert s["radius_m"] == 150 and s["start_time"] == "08:00" and s["end_time"] == "13:00"
    _, mt = make_user(role="manager")
    new = {"church_lat": LAT, "church_lng": LNG, "radius_m": 200, "start_time": "07:30", "end_time": "12:00"}
    assert client.put("/settings", headers=auth(mt), json=new).json()["radius_m"] == 200


@pytest.mark.parametrize("patch", [{"radius_m": 10}, {"radius_m": 3000}, {"start_time": "13:00", "end_time": "08:00"}])
def test_settings_validation(client, make_user, patch):
    _, mt = make_user(role="manager")
    new = {"church_lat": LAT, "church_lng": LNG, "radius_m": 150, "start_time": "08:00", "end_time": "13:00", **patch}
    assert client.put("/settings", headers=auth(mt), json=new).status_code == 422


def test_admin_cannot_update_settings(client, make_user):
    _, at = make_user(role="admin")
    new = {"church_lat": LAT, "church_lng": LNG, "radius_m": 150, "start_time": "08:00", "end_time": "13:00"}
    assert client.put("/settings", headers=auth(at), json=new).status_code == 403


def test_checkins_and_blocks_appear_in_activity_feed(client, db, church, at_time, make_user):
    _, near = make_user(full_name="Ama Near")
    _, far = make_user(full_name="Kofi Far")
    press(client, near)
    press(client, far, lat=north(400))
    texts = [a.text for a in db.query(Activity).filter_by(kind="attendance").all()]
    assert any("Ama Near" in t and "present" in t.lower() for t in texts)
    assert any("Kofi Far" in t and "too far" in t.lower() for t in texts)
