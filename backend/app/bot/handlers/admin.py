"""
Admin bot handlers.
"""
import asyncio
from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, Message

from app.bot.keyboards import get_admin_webapp_keyboard
from app.config import get_settings
from db.base import async_session_maker
from db.models import Order, User
from app.services import order as order_service
from app.services.telegram import (
    notify_user_order_confirmed,
    notify_user_order_rejected,
    notify_user_request_new_receipt,
)

router = Router()
settings = get_settings()


def is_admin(user_id: int) -> bool:
    """Check if user is an admin."""
    return settings.is_admin(user_id)


@router.message(Command("admin"))
async def cmd_admin(message: Message) -> None:
    """Handle /admin command - show admin Mini App button."""
    try:
        user_id = message.from_user.id
        
        if not is_admin(user_id):
            await message.answer("⛔ Sizda ruxsat yo'q.")
            return
        
        keyboard = get_admin_webapp_keyboard()
        
        await message.answer(
            "⚙️ <b>Boshqaruv paneli</b>\n\n"
            "Menyu, kategoriyalar va buyurtmalarni boshqarish uchun "
            "quyidagi tugmani bosing:",
            reply_markup=keyboard
        )
    except Exception as e:
        print(f"[ERROR] cmd_admin failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await message.answer("❌ Xatolik yuz berdi. Iltimos, qayta urinib ko'ring.")
        except:
            pass


async def _process_confirm_order(order_id: int, admin_user_id: int) -> None:
    """Background task to process order confirmation."""
    async with async_session_maker() as db:
        try:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order or order.status != Order.STATUS_AWAITING_CONFIRMATION:
                return
            
            from sqlalchemy import select
            result = await db.execute(
                select(User).where(User.telegram_id == admin_user_id)
            )
            admin_user = result.scalar_one_or_none()
            
            order = await order_service.update_order_status(
                db, order, Order.STATUS_AWAITING_LOCATION, admin_user
            )
            await db.commit()
            
            # Notify customer
            await notify_user_order_confirmed(order.user, order)
        except Exception as e:
            await db.rollback()
            print(f"[ERROR] _process_confirm_order failed: {e}")
            import traceback
            traceback.print_exc()


@router.callback_query(F.data.startswith("confirm_order:"))
async def callback_confirm_order(callback: CallbackQuery) -> None:
    """Handle order confirmation callback."""
    # Answer immediately to prevent Telegram timeout
    await callback.answer("⏳ Jarayonda...")
    
    if not is_admin(callback.from_user.id):
        await callback.answer("⛔ Sizda ruxsat yo'q.", show_alert=True)
        return
    
    try:
        order_id = int(callback.data.split(":")[1])
        
        # Check order status quickly
        async with async_session_maker() as db:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order:
                await callback.message.reply("❌ Buyurtma topilmadi.")
                return
            
            if order.status != Order.STATUS_AWAITING_CONFIRMATION:
                await callback.message.reply(f"ℹ️ Buyurtma holati: {order.status}")
                return
        
        # Update message UI immediately
        try:
            await callback.message.edit_reply_markup(reply_markup=None)
        except Exception:
            pass
        
        await callback.message.reply(
            f"✅ Buyurtma #{order_id} tasdiqlandi!\n"
            f"Mijozdan joylashuv so'ralmoqda..."
        )
        
        # Process in background
        asyncio.create_task(_process_confirm_order(order_id, callback.from_user.id))
        
    except Exception as e:
        print(f"[ERROR] callback_confirm_order failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await callback.message.reply("❌ Xatolik yuz berdi.")
        except:
            pass


async def _process_reject_order(order_id: int, admin_user_id: int, reason: str = "Admin tomonidan rad etildi") -> None:
    """Background task to process order rejection."""
    async with async_session_maker() as db:
        try:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order or order.status in [Order.STATUS_COMPLETED, Order.STATUS_REJECTED]:
                return
            
            from sqlalchemy import select
            result = await db.execute(
                select(User).where(User.telegram_id == admin_user_id)
            )
            admin_user = result.scalar_one_or_none()
            
            order = await order_service.reject_order(db, order, reason, admin_user)
            await db.commit()
            
            await notify_user_order_rejected(order.user, order, reason)
        except Exception as e:
            await db.rollback()
            print(f"[ERROR] _process_reject_order failed: {e}")
            import traceback
            traceback.print_exc()


@router.callback_query(F.data.startswith("reject_order:"))
async def callback_reject_order(callback: CallbackQuery) -> None:
    """Handle order rejection callback."""
    # Answer immediately
    await callback.answer("⏳ Jarayonda...")
    
    if not is_admin(callback.from_user.id):
        await callback.answer("⛔ Sizda ruxsat yo'q.", show_alert=True)
        return
    
    try:
        order_id = int(callback.data.split(":")[1])
        
        # Quick status check
        async with async_session_maker() as db:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order:
                await callback.message.reply("❌ Buyurtma topilmadi.")
                return
            
            if order.status in [Order.STATUS_COMPLETED, Order.STATUS_REJECTED]:
                await callback.message.reply(f"ℹ️ Buyurtma holati: {order.status}")
                return
        
        # Update UI immediately
        try:
            await callback.message.edit_reply_markup(reply_markup=None)
        except Exception:
            pass
        
        await callback.message.reply(f"❌ Buyurtma #{order_id} rad etildi.")
        
        # Process in background
        asyncio.create_task(_process_reject_order(order_id, callback.from_user.id))
        
    except Exception as e:
        print(f"[ERROR] callback_reject_order failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await callback.message.reply("❌ Xatolik yuz berdi.")
        except:
            pass


async def _process_request_receipt(order_id: int) -> None:
    """Background task to process receipt request."""
    async with async_session_maker() as db:
        try:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order or order.status != Order.STATUS_AWAITING_CONFIRMATION:
                return
            
            order.status = Order.STATUS_AWAITING_RECEIPT
            order.receipt_file_path = None
            await db.commit()
            
            await notify_user_request_new_receipt(order.user, order)
        except Exception as e:
            await db.rollback()
            print(f"[ERROR] _process_request_receipt failed: {e}")
            import traceback
            traceback.print_exc()


@router.callback_query(F.data.startswith("request_receipt:"))
async def callback_request_receipt(callback: CallbackQuery) -> None:
    """Handle request for new receipt photo."""
    # Answer immediately
    await callback.answer("⏳ Jarayonda...")
    
    if not is_admin(callback.from_user.id):
        await callback.answer("⛔ Sizda ruxsat yo'q.", show_alert=True)
        return
    
    try:
        order_id = int(callback.data.split(":")[1])
        
        # Quick status check
        async with async_session_maker() as db:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order:
                await callback.message.reply("❌ Buyurtma topilmadi.")
                return
            
            if order.status != Order.STATUS_AWAITING_CONFIRMATION:
                await callback.message.reply(f"ℹ️ Buyurtma holati: {order.status}")
                return
        
        # Update UI immediately
        try:
            await callback.message.edit_reply_markup(reply_markup=None)
        except Exception:
            pass
        
        await callback.message.reply(
            f"🧾 Buyurtma #{order_id} uchun yangi chek so'raldi."
        )
        
        # Process in background
        asyncio.create_task(_process_request_receipt(order_id))
        
    except Exception as e:
        print(f"[ERROR] callback_request_receipt failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await callback.message.reply("❌ Xatolik yuz berdi.")
        except:
            pass


# Handle tracking link from admin (only when replying to order messages)
@router.message(F.text & F.text.startswith("http") & F.reply_to_message)
async def handle_tracking_link(message: Message) -> None:
    """Handle tracking link sent by admin as reply to order message."""
    if not is_admin(message.from_user.id) or not message.reply_to_message:
        return
    
    # Extract order ID from replied message
    import re
    replied_text = message.reply_to_message.text or message.reply_to_message.caption or ""
    match = re.search(r"#(\d+)", replied_text)
    if not match:
        return
    
    try:
        order_id = int(match.group(1))
        tracking_link = message.text.strip()
        
        async with async_session_maker() as db:
            order = await order_service.get_order_by_id(db, order_id)
            
            if not order:
                await message.reply("❌ Buyurtma topilmadi.")
                return
            
            if order.status not in [Order.STATUS_CONFIRMED, Order.STATUS_IN_DELIVERY]:
                await message.reply("ℹ️ Bu buyurtmaga havola qo'shib bo'lmaydi.")
                return
            
            order = await order_service.add_tracking_link(db, order, tracking_link)
            await db.commit()
            
            await message.reply(f"✅ Kuzatish havolasi yuborildi: #{order_id}")
            
            from app.services.telegram import notify_user_tracking_link
            await notify_user_tracking_link(order.user, order)
            
    except Exception as e:
        print(f"[ERROR] handle_tracking_link failed: {e}")
        import traceback
        traceback.print_exc()
        try:
            await message.reply("❌ Xatolik yuz berdi.")
        except:
            pass

