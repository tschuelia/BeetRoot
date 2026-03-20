from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Balcony Garden Planner API"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/beetroot"
    allowed_origins: list[str] = ["http://localhost:5173"]
    bootstrap_seed_catalog: bool = True

    model_config = SettingsConfigDict(
        env_prefix="BEETROOT_",
        env_file="backend/.env",
        env_file_encoding="utf-8",
    )


settings = Settings()
