"""
Telegram bot keyboards.
"""
from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    WebAppInfo,
)

from app.config import get_settings

settings = get_settings()


def get_customer_webapp_keyboard() -> InlineKeyboardMarkup:
    """Get keyboard with customer Mini App button."""
    return InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(
                text="🍔 Buyurtma berish",
                web_app=WebAppInfo(url=settings.WEBAPP_URL)
            )
        ]
    ])


def get_admin_webapp_keyboard() -> InlineKeyboardMarkup:
    """Get keyboard with admin Mini App button."""
    return InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(
                text="⚙️ Boshqaruv paneli",
                web_app=WebAppInfo(url=f"{settings.WEBAPP_URL}/admin")
            )
        ]
    ])


def get_order_admin_keyboard(order_id: int) -> InlineKeyboardMarkup:
    """Get admin action keyboard for an order."""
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

