"""
Application configuration loaded from environment variables.
"""
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings from .env file."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )
    
    # Bot configuration
    BOT_TOKEN: str
    ADMIN_IDS: str  # Comma-separated list of admin Telegram IDs
    ADMIN_CHAT_ID: int  # Chat ID for admin notifications
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/restaurant"
    
    # Payment
    CARD_NUMBER: str
    CARD_HOLDER: str = ""
    
    # App URLs
    WEBAPP_URL: str = "https://restaurant.example.com"
    API_URL: str = "http://localhost:8000"
    
    # Security
    SECRET_KEY: str = "change-this-in-production"
    
    # File uploads
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024  # 10 MB
    
    # Timezone
    TIMEZONE: str = "Asia/Tashkent"  # UTC+5
    
    @property
    def admin_ids_list(self) -> List[int]:
        """Parse comma-separated admin IDs into a list of integers."""
        return [int(id.strip()) for id in self.ADMIN_IDS.split(",") if id.strip()]
    
    def is_admin(self, telegram_id: int) -> bool:
        """Check if a Telegram user ID is in the admin list."""
        return telegram_id in self.admin_ids_list


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()

