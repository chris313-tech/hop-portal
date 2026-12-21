import os

from sqlalchemy import create_engine, inspect, text

from app.config import settings
from app.db import ensure_columns
from app.models import Activity
from tests.conftest import auth

AUDIO = b"\x1aE\xdf\xa3" + b"\x00" * 2000  # bytes of a small recording


def post_voice(client, t, title="Sunday reminder", data=AUDIO, ctype="audio/webm", name="voice.webm"):
    return client.post("/announcements/voice", headers=auth(t), data={"title": title},
                       files={"file": (name, data, ctype)})


def test_elder_posts_voice_message_and_members_get_it(client, db, make_user):
    _, at = make_user(role="admin", phone="0200000002", full_name="Elder Mensah")
    _, mt = make_user(phone="0200000003")
    r = post_voice(client, at)
    assert r.status_code == 201
    a = r.json()
    assert a["title"] == "Sunday reminder" and a["author"] == "Elder Mensah"
    assert a["audio_url"].startswith("/uploads/voice/") and a["audio_url"].endswith(".webm")
    path = os.path.join(settings.uploads_dir, a["audio_url"].removeprefix("/uploads/"))
    with open(path, "rb") as f:
        assert f.read() == AUDIO
    listed = client.get("/announcements", headers=auth(mt)).json()
    assert listed[0]["audio_url"] == a["audio_url"]
    assert client.get("/announcements/unread-count", headers=auth(mt)).json() == {"count": 1}
    assert db.query(Activity).filter_by(kind="announcement").count() == 1


def test_voice_without_title_gets_a_default(client, make_user):
    _, at = make_user(role="manager")
    r = post_voice(client, at, title="")
    assert r.status_code == 201 and r.json()["title"] == "Voice message"


def test_iphone_recording_saved_as_m4a(client, make_user):
    _, at = make_user(role="admin")
    r = post_voice(client, at, ctype="audio/mp4", name="voice.mp4")
    assert r.json()["audio_url"].endswith(".m4a")


def test_member_cannot_post_voice(client, make_user):
    _, mt = make_user()
    assert post_voice(client, mt).status_code == 403


def test_not_audio_or_empty_is_refused(client, make_user):
    _, at = make_user(role="admin")
    assert post_voice(client, at, ctype="image/jpeg", name="x.jpg").status_code == 400
    assert post_voice(client, at, data=b"").status_code == 400


def test_text_announcement_has_no_audio(client, make_user):
    _, at = make_user(role="admin")
    r = client.post("/announcements", headers=auth(at), json={"title": "Hi", "body": "Text"})
    assert r.json()["audio_url"] is None


def test_old_database_gets_audio_column(tmp_path):
    eng = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with eng.begin() as c:
        c.execute(text("CREATE TABLE announcements (id INTEGER PRIMARY KEY, title VARCHAR(200), body TEXT, "
                       "created_by INTEGER, created_at DATETIME, deleted_at DATETIME)"))
    ensure_columns(eng)
    ensure_columns(eng)  # safe to run on every start
    assert "audio_file" in {c["name"] for c in inspect(eng).get_columns("announcements")}
