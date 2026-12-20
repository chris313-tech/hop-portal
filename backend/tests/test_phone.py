import pytest

from app.phone import normalize_phone


@pytest.mark.parametrize("raw", ["024 123 4567", "0241234567", "+233241234567", "233241234567", "+233 24 123 4567"])
def test_normalize_phone_same_number(raw):
    assert normalize_phone(raw) == "+233241234567"


@pytest.mark.parametrize("raw", ["12345", "", "02412345678", "abcdefghij"])
def test_normalize_phone_rejects_bad(raw):
    with pytest.raises(ValueError):
        normalize_phone(raw)
