"""
Start command handler.
"""
from aiogram import Router
from aiogram.filters import CommandStart
from aiogram.types import Message, KeyboardButton, ReplyKeyboardMarkup, ReplyKeyboardRemove
from sqlalchemy import select

from app.bot.keyboards import get_customer_webapp_keyboard
from db.base import async_session_maker
from db.models import User

router = Router()


def get_phone_keyboard() -> ReplyKeyboardMarkup:
    """Get keyboard with phone number request button."""
    keyboard = ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="📱 Telefon raqamni yuborish", request_contact=True)]
        ],
        resize_keyboard=True,
        one_time_keyboard=True
    )
    return keyboard


@router.message(CommandStart())
async def cmd_start(message: Message) -> None:
    """Handle /start command - check phone number and show Mini App button."""
    try:
        user_name = message.from_user.first_name or "Mijoz"
        telegram_id = message.from_user.id
        
        # Check if user exists and has phone number
        async with async_session_maker() as db:
            result = await db.execute(
                select(User).where(User.telegram_id == telegram_id)
            )
            user = result.scalar_one_or_none()
            
            # If user doesn't exist or doesn't have phone number, request it
            if not user or not user.phone_number:
                await message.answer(
                    f"Assalomu alaykum, {user_name}! 👋\n\n"
                    f"🍽️ <b>Restoran</b> ga xush kelibsiz!\n\n"
                    f"📱 Buyurtma berish uchun telefon raqamingizni yuboring:",
                    reply_markup=get_phone_keyboard()
                )
                return
        
        # User has phone number, show Mini App button
        await message.answer(
            f"Assalomu alaykum, {user_name}! 👋\n\n"
            f"🍽️ <b>Restoran</b> ga xush kelibsiz!\n\n"
            f"Mazali taomlar va ichimliklar buyurtma qilish uchun "
            f"quyidagi tugmani bosing:",
            reply_markup=get_customer_webapp_keyboard()
        )
    except Exception as e:
        print(f"[ERROR] cmd_start failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await message.answer("❌ Xatolik yuz berdi. Iltimos, qayta urinib ko'ring.")
        except:
            pass


@router.message(lambda message: message.contact is not None)
async def handle_contact(message: Message) -> None:
    """Handle phone number contact from user."""
    try:
        if not message.contact:
            return
        
        telegram_id = message.from_user.id
        phone_number = message.contact.phone_number
        
        # Remove + if present
        if phone_number.startswith('+'):
            phone_number = phone_number[1:]
        
        async with async_session_maker() as db:
            result = await db.execute(
                select(User).where(User.telegram_id == telegram_id)
            )
            user = result.scalar_one_or_none()
            
            if user:
                # Update existing user
                user.phone_number = phone_number
                user.username = message.from_user.username or user.username
                user.first_name = message.from_user.first_name or user.first_name
                user.last_name = message.from_user.last_name or user.last_name
            else:
                # Create new user
                from app.config import get_settings
                settings = get_settings()
                
                user = User(
                    telegram_id=telegram_id,
                    username=message.from_user.username,
                    first_name=message.from_user.first_name,
                    last_name=message.from_user.last_name,
                    phone_number=phone_number,
                    is_admin=settings.is_admin(telegram_id)
                )
                db.add(user)
            
            await db.commit()
            
            # Remove the phone number keyboard first
            await message.answer(
                "✅ Rahmat! Telefon raqamingiz qabul qilindi.",
                reply_markup=ReplyKeyboardRemove()
            )
            
            # Send welcome message with Mini App button
            user_name = message.from_user.first_name or "Mijoz"
            await message.answer(
                f"🍽️ <b>Restoran</b> ga xush kelibsiz!\n\n"
                f"Mazali taomlar va ichimliklar buyurtma qilish uchun "
                f"quyidagi tugmani bosing:",
                reply_markup=get_customer_webapp_keyboard()
            )
    except Exception as e:
        print(f"[ERROR] handle_contact failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await message.answer("❌ Xatolik yuz berdi. Iltimos, qayta urinib ko'ring.")
        except:
            pass

