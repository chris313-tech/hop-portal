"""App settings, read from environment variables or backend/.env."""
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET = "dev-only-secret-change-me-in-production-0123456789"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./hop.db"
    jwt_secret: str = DEV_SECRET
    jwt_minutes: int = 60 * 24 * 180  # 6 months: the home-screen app opens straight in
    cors_origins: str = "http://localhost:5173"
    uploads_dir: str = "uploads"
    timezone: str = "Africa/Accra"
    manager_phone: str = ""
    manager_pin: str = ""
    manager_name: str = "Manager"

    @model_validator(mode="after")
    def _real_secret_outside_local_dev(self):
        """Anyone who knows the default secret could sign in as the manager, so a
        real (non-SQLite) database needs its own long JWT_SECRET."""
        if not self.database_url.startswith("sqlite") and (self.jwt_secret == DEV_SECRET or len(self.jwt_secret) < 32):
            raise ValueError("Set JWT_SECRET to a long random string (32+ characters) before using a real database")
        return self

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
