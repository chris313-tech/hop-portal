import pytest
from pydantic import ValidationError

from app.config import DEV_SECRET, Settings


def test_default_secret_refused_with_a_real_database():
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(_env_file=None, database_url="postgresql+psycopg://u:p@db/hop", jwt_secret=DEV_SECRET)


def test_short_secret_refused_with_a_real_database():
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(_env_file=None, database_url="postgresql+psycopg://u:p@db/hop", jwt_secret="short")


def test_default_secret_ok_for_local_sqlite():
    assert Settings(_env_file=None, database_url="sqlite:///./hop.db").jwt_secret == DEV_SECRET


def test_strong_secret_ok_with_postgres():
    s = Settings(_env_file=None, database_url="postgresql+psycopg://u:p@db/hop", jwt_secret="x" * 40)
    assert s.jwt_secret == "x" * 40
