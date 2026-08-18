from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "ASTRA"
    VERSION: str = "0.1.0"
    API_V1_STR: str = "/api/v1"
    DEBUG: bool = True
    
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "astra_user"
    POSTGRES_PASSWORD: str = "astra_password"
    POSTGRES_DB: str = "astra_db"
    DATABASE_URL: str = "postgresql+asyncpg://astra_user:astra_password@localhost:5432/astra_db"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
