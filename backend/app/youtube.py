"""Read the video id out of a YouTube link."""
import re
from urllib.parse import parse_qs, urlparse

_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"}


def parse_youtube_id(url: str) -> str:
    url = (url or "").strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    u = urlparse(url)
    host = (u.hostname or "").lower()
    if host not in _HOSTS:
        raise ValueError("Please paste a YouTube link")
    vid = None
    if host.endswith("youtu.be"):
        vid = u.path.strip("/").split("/")[0]
    elif u.path == "/watch":
        vid = (parse_qs(u.query).get("v") or [None])[0]
    else:
        parts = u.path.strip("/").split("/")
        if len(parts) >= 2 and parts[0] in ("live", "shorts", "embed"):
            vid = parts[1]
    if not vid or not _ID.match(vid):
        raise ValueError("That YouTube link does not point to a video")
    return vid
