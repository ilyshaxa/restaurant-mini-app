"""
Common bot handlers (help, errors).
"""
import logging

from aiogram import Router
from aiogram.filters import Command
from aiogram.types import Message, ErrorEvent

router = Router()
logger = logging.getLogger(__name__)


@router.message(Command("help"))
async def cmd_help(message: Message) -> None:
    """Handle /help command."""
    await message.answer(
        "🍽️ <b>Restoran Bot</b>\n\n"
        "Buyurtma berish uchun /start buyrug'ini yuboring.\n\n"
        "📞 Murojaat uchun: @admin_username"
    )


@router.error()
async def error_handler(event: ErrorEvent) -> bool:
    """Handle errors in bot handlers."""
    import traceback
    
    logger.error(f"Error handling update: {event.exception}")
    print(f"[ERROR] Bot error: {event.exception}")
    print(f"[ERROR] Update type: {type(event.update)}")
    traceback.print_exc()
    
    # Don't suppress the error - let aiogram handle it
    # Returning False means we didn't handle it, so aiogram will log it
    return False

