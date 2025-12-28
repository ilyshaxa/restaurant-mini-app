"""
FastAPI dependencies for authentication and database access.
"""
from typing import Annotated, Optional

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.core.webapp_auth import validate_init_data, WebAppUser
from db.base import get_db
from db.models import User


async def get_current_user_from_webapp(
    authorization: Annotated[Optional[str], Header()] = None,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User:
    """
    Validate Telegram WebApp initData and return the current user.
    Creates user if they don't exist.
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header required"
        )
    
    # Expected format: "tma <initData>"
    if not authorization.startswith("tma "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization format"
        )
    
    init_data = authorization[4:]  # Remove "tma " prefix
    
    # Validate and parse initData
    webapp_user = validate_init_data(init_data, settings.BOT_TOKEN)
    if not webapp_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired initData"
        )
    
    # Get or create user
    user = await get_or_create_user(db, webapp_user, settings)
    return user


async def get_or_create_user(
    db: AsyncSession,
    webapp_user: WebAppUser,
    settings: Settings
) -> User:
    """Get existing user or create new one from WebApp data."""
    result = await db.execute(
        select(User).where(User.telegram_id == webapp_user.id)
    )
    user = result.scalar_one_or_none()
    
    if user:
        # Update user info if changed
        user.username = webapp_user.username
        user.first_name = webapp_user.first_name
        user.last_name = webapp_user.last_name
        # Check if user is admin based on settings
        user.is_admin = settings.is_admin(webapp_user.id)
        await db.flush()
    else:
        # Create new user
        user = User(
            telegram_id=webapp_user.id,
            username=webapp_user.username,
            first_name=webapp_user.first_name,
            last_name=webapp_user.last_name,
            is_admin=settings.is_admin(webapp_user.id)
        )
        db.add(user)
        await db.flush()
    
    return user


async def get_admin_user(
    user: User = Depends(get_current_user_from_webapp),
) -> User:
    """
    Dependency that ensures the current user is an admin.
    Raises 403 if user is not an admin.
    """
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ruxsat yo'q"  # Access denied in Uzbek
        )
    return user


# Type aliases for cleaner dependency injection
CurrentUser = Annotated[User, Depends(get_current_user_from_webapp)]
AdminUser = Annotated[User, Depends(get_admin_user)]
DbSession = Annotated[AsyncSession, Depends(get_db)]
AppSettings = Annotated[Settings, Depends(get_settings)]

