"""
Telegram notification service.
Sends messages to admins and users.
"""
from pathlib import Path
from typing import Optional

from aiogram.types import FSInputFile, InlineKeyboardButton, InlineKeyboardMarkup

from app.config import get_settings
from db.models import Order, User

settings = get_settings()

# Import bot lazily to avoid circular imports
def get_bot():
    from app.bot.loader import bot
    return bot


def format_order_message(order: Order, user: User) -> str:
    """Format order details for admin notification."""
    items_text = "\n".join([
        f"  • {item['name_uz']} x{item['quantity']} = {item['subtotal']:,} so'm"
        for item in order.items_snapshot.get("items", [])
    ])
    
    user_info = f"@{user.username}" if user.username else f"{user.first_name or ''} {user.last_name or ''}".strip()
    phone_info = f"\n📱 Telefon: <code>+{user.phone_number}</code>" if user.phone_number else "\n📱 Telefon: <i>Kiritilmagan</i>"
    
    return (
        f"🆕 <b>Yangi buyurtma #{order.id}</b>\n\n"
        f"👤 Mijoz: {user_info}\n"
        f"🆔 Telegram ID: <code>{user.telegram_id}</code>{phone_info}\n\n"
        f"📦 <b>Buyurtma:</b>\n{items_text}\n\n"
        f"💰 <b>Jami: {order.total_amount:,} so'm</b>\n\n"
        f"📅 Sana: {order.created_at.strftime('%d.%m.%Y %H:%M')}"
    )


def get_admin_order_keyboard(order_id: int) -> InlineKeyboardMarkup:
    """Create inline keyboard for admin order actions."""
    return InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(
                text="✅ Tasdiqlash",
                callback_data=f"confirm_order:{order_id}"
            ),
            InlineKeyboardButton(
                text="❌ Rad etish",
                callback_data=f"reject_order:{order_id}"
            )
        ],
        [
            InlineKeyboardButton(
                text="🧾 Boshqa rasm so'rash",
                callback_data=f"request_receipt:{order_id}"
            )
        ]
    ])


async def notify_admin_new_order(order: Order, user: User) -> Optional[int]:
    """Send new order notification to admin chat."""
    bot = get_bot()
    
    message_text = format_order_message(order, user)
    message_text += "\n\n⏳ <i>Chek kutilmoqda...</i>"
    
    try:
        msg = await bot.send_message(
            chat_id=settings.ADMIN_CHAT_ID,
            text=message_text,
            parse_mode="HTML"
        )
        return msg.message_id
    except Exception as e:
        print(f"Error sending admin notification: {e}")
        return None


async def notify_admin_receipt(
    order: Order,
    user: User,
    receipt_path: str,
    upload_dir: str
) -> Optional[int]:
    """Send receipt photo to admin with action buttons."""
    bot = get_bot()
    
    message_text = format_order_message(order, user)
    message_text += "\n\n📸 <b>To'lov cheki yuklandi!</b>"
    
    try:
        # Send photo with caption and buttons
        full_path = Path(upload_dir) / receipt_path
        
        if full_path.exists():
            photo = FSInputFile(full_path)
            msg = await bot.send_photo(
                chat_id=settings.ADMIN_CHAT_ID,
                photo=photo,
                caption=message_text,
                parse_mode="HTML",
                reply_markup=get_admin_order_keyboard(order.id)
            )
        else:
            # Fallback to text-only message
            msg = await bot.send_message(
                chat_id=settings.ADMIN_CHAT_ID,
                text=message_text + f"\n\n⚠️ Rasm fayli topilmadi: {receipt_path}",
                parse_mode="HTML",
                reply_markup=get_admin_order_keyboard(order.id)
            )
        
        return msg.message_id
    except Exception as e:
        print(f"Error sending receipt notification: {e}")
        return None


async def notify_admin_location(order: Order, user: User) -> None:
    """Send location to admin chat."""
    bot = get_bot()
    
    user_info = f"@{user.username}" if user.username else f"{user.first_name or ''}"
    phone_info = f"\n📱 Telefon: <code>+{user.phone_number}</code>" if user.phone_number else ""
    
    try:
        # Send location
        await bot.send_location(
            chat_id=settings.ADMIN_CHAT_ID,
            latitude=order.latitude,
            longitude=order.longitude
        )
        
        # Send info message
        address_text = f"\n📍 Manzil: {order.address_text}" if order.address_text else ""
        await bot.send_message(
            chat_id=settings.ADMIN_CHAT_ID,
            text=(
                f"📍 <b>Buyurtma #{order.id} uchun joylashuv</b>\n\n"
                f"👤 Mijoz: {user_info}{phone_info}{address_text}\n\n"
                f"Yetkazib berish havolasini yuboring."
            ),
            parse_mode="HTML"
        )
    except Exception as e:
        print(f"Error sending location notification: {e}")


async def notify_user_order_confirmed(user: User, order: Order) -> None:
    """Notify user that their order is confirmed."""
    bot = get_bot()
    
    try:
        await bot.send_message(
            chat_id=user.telegram_id,
            text=(
                f"✅ <b>Buyurtma #{order.id} tasdiqlandi!</b>\n\n"
                f"Iltimos, yetkazib berish uchun joylashuvingizni yuboring.\n\n"
                f"📍 Ilovadagi «Joylashuv» tugmasini bosing."
            ),
            parse_mode="HTML"
        )
    except Exception as e:
        print(f"Error notifying user about confirmation: {e}")


async def notify_user_order_rejected(
    user: User,
    order: Order,
    reason: Optional[str] = None
) -> None:
    """Notify user that their order is rejected."""
    bot = get_bot()
    
    reason_text = f"\n\n📝 Sabab: {reason}" if reason else ""
    
    try:
        await bot.send_message(
            chat_id=user.telegram_id,
            text=(
                f"❌ <b>Buyurtma #{order.id} rad etildi</b>{reason_text}\n\n"
                f"Iltimos, qaytadan buyurtma bering yoki operatorga murojaat qiling."
            ),
            parse_mode="HTML"
        )
    except Exception as e:
        print(f"Error notifying user about rejection: {e}")


async def notify_user_request_new_receipt(user: User, order: Order) -> None:
    """Request user to send a clearer receipt photo."""
    bot = get_bot()
    
    try:
        await bot.send_message(
            chat_id=user.telegram_id,
            text=(
                f"📸 <b>Buyurtma #{order.id}</b>\n\n"
                f"Iltimos, to'lov chekining aniqroq rasmini yuboring.\n"
                f"Rasm yaxshi ko'rinishi kerak."
            ),
            parse_mode="HTML"
        )
    except Exception as e:
        print(f"Error requesting new receipt: {e}")


async def notify_user_tracking_link(user: User, order: Order) -> None:
    """Send tracking link to user."""
    bot = get_bot()
    
    try:
        await bot.send_message(
            chat_id=user.telegram_id,
            text=(
                f"🚗 <b>Buyurtma #{order.id} yo'lda!</b>\n\n"
                f"📍 Kuzatish havolasi:\n{order.tracking_link}"
            ),
            parse_mode="HTML"
        )
    except Exception as e:
        print(f"Error sending tracking link: {e}")

