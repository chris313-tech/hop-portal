import pytest

from app.youtube import parse_youtube_id

ID = "dQw4w9WgXcQ"


@pytest.mark.parametrize("url", [
    f"https://www.youtube.com/watch?v={ID}",
    f"https://youtube.com/watch?v={ID}&t=30s",
    f"https://m.youtube.com/watch?feature=share&v={ID}",
    f"https://youtu.be/{ID}?si=abc123",
    f"https://www.youtube.com/live/{ID}?feature=shared",
    f"https://youtube.com/shorts/{ID}",
    f"youtube.com/watch?v={ID}",
])
def test_parses(url):
    assert parse_youtube_id(url) == ID


@pytest.mark.parametrize("url", ["https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "not a link", "https://evil.com/watch?v=" + ID])
def test_rejects(url):
    with pytest.raises(ValueError):
        parse_youtube_id(url)
