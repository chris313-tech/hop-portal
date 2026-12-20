from datetime import date

from app.geo import haversine_m
from app.timeutil import last_sundays


def test_haversine_zero():
    assert haversine_m(5.6, -0.18, 5.6, -0.18) == 0


def test_haversine_known_distance():
    # 0.001 degrees of latitude is about 111.2 m
    assert 110 < haversine_m(5.6, -0.18, 5.601, -0.18) < 112


def test_last_sundays_from_sunday_and_midweek():
    assert last_sundays(2, date(2026, 12, 20)) == [date(2026, 12, 20), date(2026, 12, 13)]
    assert last_sundays(1, date(2026, 12, 23)) == [date(2026, 12, 20)]
    assert last_sundays(1, date(2026, 12, 19)) == [date(2026, 12, 13)]
