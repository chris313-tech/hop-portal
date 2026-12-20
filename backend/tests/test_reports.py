from datetime import date, datetime

import pytest

from app import timeutil
from app.models import BlockedCheckin, Checkin, User
from tests.conftest import auth


@pytest.fixture
def data(db, make_user, monkeypatch):
    monkeypatch.setattr(timeutil, "now_local", lambda: datetime(2026, 12, 20, 10, 0))
    m1, _ = make_user(gender="male")
    m2, _ = make_user(gender="male")
    f1, _ = make_user(gender="female")
    gone, _ = make_user(gender="female")
    db.get(User, gone["id"]).deleted_at = datetime(2026, 12, 1)
    rows = [  # (user, sunday, gender)
        (m1, date(2026, 12, 20), "male"), (f1, date(2026, 12, 20), "female"),
        (m1, date(2026, 12, 13), "male"), (m2, date(2026, 12, 13), "male"), (f1, date(2026, 12, 13), "female"),
        (f1, date(2026, 12, 6), "female"),
    ]
    for u, d, g in rows:
        db.add(Checkin(user_id=u["id"], sunday=d, distance_m=5, gender=g))
    db.add(BlockedCheckin(user_id=m2["id"], code="too_far", sunday=date(2026, 12, 20)))
    db.commit()
    _, mt = make_user(role="manager", gender="male")
    return mt


def test_attendance_report(client, data):
    r = client.get("/reports/attendance?weeks=8", headers=auth(data)).json()
    assert len(r["weeks"]) == 8
    assert r["weeks"][0] == {"date": "2026-12-20", "male": 1, "female": 1, "total": 2}
    assert r["weeks"][1] == {"date": "2026-12-13", "male": 2, "female": 1, "total": 3}
    assert r["weeks"][2]["total"] == 1 and r["weeks"][3]["total"] == 0
    assert r["totals"] == {"male": 3, "female": 3, "total": 6}
    assert r["averages"] == {"male": 0, "female": 0, "total": 1}  # 3/8, 3/8, 6/8 rounded


def test_attendance_csv(client, data):
    r = client.get("/reports/attendance.csv?weeks=8", headers=auth(data))
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    lines = r.text.strip().splitlines()
    assert lines[0] == "Sunday,Males,Females,Total"
    assert lines[1] == "2026-12-20,1,1,2"
    assert lines[-1] == "Total,3,3,6"


def test_overview(client, data):
    r = client.get("/reports/overview", headers=auth(data)).json()
    assert r["members"] == {"total": 4, "male": 3, "female": 1}  # deleted one excluded, manager included
    assert r["last_sunday"] == {"date": "2026-12-20", "male": 1, "female": 1, "total": 2}
    assert r["blocked_last_sunday"] == 1
    assert len(r["weeks"]) == 8


def test_activity_filter(client, data):
    all_ = client.get("/reports/activity", headers=auth(data)).json()
    assert len(all_) >= 5 and all(a["kind"] == "new_member" for a in all_)
    assert client.get("/reports/activity?kind=video", headers=auth(data)).json() == []


def test_admin_cannot_see_reports(client, make_user):
    _, at = make_user(role="admin")
    for path in ("/reports/attendance", "/reports/attendance.csv", "/reports/overview", "/reports/activity"):
        assert client.get(path, headers=auth(at)).status_code == 403
