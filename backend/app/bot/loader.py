"""
Telegram bot initialization and dispatcher setup.
"""
from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.client.session.aiohttp import AiohttpSession
from aiogram.enums import ParseMode

from app.config import get_settings

settings = get_settings()

# Create a custom session with increased connection limit for better concurrency
# Default is 100, we'll use 200 to handle more simultaneous requests
session = AiohttpSession(limit=200)

# Initialize bot with custom session and default parse mode
bot = Bot(
    token=settings.BOT_TOKEN,
    session=session,
    default=DefaultBotProperties(parse_mode=ParseMode.HTML)
)

# Initialize dispatcher
dp = Dispatcher()


async def start_bot() -> None:
    """Start the bot polling."""
    from app.bot.handlers import start, admin, common
    
    print("[BOT] Registering routers...")
    
    # Register routers
    dp.include_router(common.router)
    dp.include_router(start.router)
    dp.include_router(admin.router)
    
    print("[BOT] Starting polling...")
    
    # Start polling with explicit concurrent handling
    # handle_as_tasks=True (default) ensures each update is processed in a separate task
    # This allows multiple requests to be handled simultaneously
    try:
        await dp.start_polling(
            bot,
            allowed_updates=dp.resolve_used_update_types(),
            handle_as_tasks=True,  # Explicitly enable concurrent task handling
            polling_timeout=10,  # Long polling timeout
        )
    except Exception as e:
        print(f"[BOT] Polling error: {e}")
        import traceback
        traceback.print_exc()
        raise


async def stop_bot() -> None:
    """Stop the bot."""
    await bot.session.close()

