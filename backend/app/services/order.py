"""
Order service for order management operations.
"""
from datetime import datetime, timedelta
from typing import List, Optional

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from db.models import CartItem, Order, User


async def create_order_from_cart(
    db: AsyncSession,
    user: User,
    cart_items: List[CartItem]
) -> Order:
    """Create an order from the user's cart items."""
    # Build items snapshot
    items_snapshot = {
        "items": [
            {
                "id": item.menu_item.id,
                "name_uz": item.menu_item.name_uz,
                "price": item.menu_item.price,
                "quantity": item.quantity,
                "subtotal": item.menu_item.price * item.quantity
            }
            for item in cart_items
        ]
    }
    
    total_amount = sum(item.menu_item.price * item.quantity for item in cart_items)
    
    order = Order(
        user_id=user.id,
        total_amount=total_amount,
        status=Order.STATUS_AWAITING_RECEIPT,
        items_snapshot=items_snapshot
    )
    db.add(order)
    await db.flush()
    
    return order


async def get_order_by_id(db: AsyncSession, order_id: int) -> Optional[Order]:
    """Get an order by ID with user relationship loaded."""
    result = await db.execute(
        select(Order)
        .where(Order.id == order_id)
        .options(selectinload(Order.user))
    )
    return result.scalar_one_or_none()


async def get_user_order_by_id(
    db: AsyncSession, 
    user: User, 
    order_id: int
) -> Optional[Order]:
    """Get a user's order by ID."""
    result = await db.execute(
        select(Order).where(
            Order.id == order_id,
            Order.user_id == user.id
        )
    )
    return result.scalar_one_or_none()


async def get_user_active_order(db: AsyncSession, user: User) -> Optional[Order]:
    """Get the user's current active order (not completed or rejected)."""
    result = await db.execute(
        select(Order)
        .where(
            Order.user_id == user.id,
            Order.status.not_in([Order.STATUS_COMPLETED, Order.STATUS_REJECTED])
        )
        .order_by(Order.created_at.desc())
    )
    return result.scalar_one_or_none()


async def get_user_orders(
    db: AsyncSession, 
    user: User, 
    limit: int = 10
) -> List[Order]:
    """Get user's recent orders."""
    result = await db.execute(
        select(Order)
        .where(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


async def update_order_status(
    db: AsyncSession,
    order: Order,
    status: str,
    admin_user: Optional[User] = None
) -> Order:
    """Update order status."""
    order.status = status
    if admin_user:
        order.confirmed_by = admin_user.id
    await db.flush()
    return order


async def add_receipt_to_order(
    db: AsyncSession,
    order: Order,
    file_path: str,
    telegram_file_id: Optional[str] = None
) -> Order:
    """Add receipt information to order."""
    order.receipt_file_path = file_path
    order.receipt_telegram_file_id = telegram_file_id
    order.status = Order.STATUS_AWAITING_CONFIRMATION
    await db.flush()
    return order


async def add_location_to_order(
    db: AsyncSession,
    order: Order,
    latitude: float,
    longitude: float,
    address_text: Optional[str] = None
) -> Order:
    """Add delivery location to order."""
    order.latitude = latitude
    order.longitude = longitude
    order.address_text = address_text
    order.status = Order.STATUS_CONFIRMED
    await db.flush()
    return order


async def add_tracking_link(
    db: AsyncSession,
    order: Order,
    tracking_link: str
) -> Order:
    """Add tracking link to order."""
    order.tracking_link = tracking_link
    order.status = Order.STATUS_IN_DELIVERY
    await db.flush()
    return order


async def reject_order(
    db: AsyncSession,
    order: Order,
    reason: Optional[str] = None,
    admin_user: Optional[User] = None
) -> Order:
    """Reject an order."""
    order.status = Order.STATUS_REJECTED
    order.rejection_reason = reason
    if admin_user:
        order.confirmed_by = admin_user.id
    await db.flush()
    return order


async def complete_order(db: AsyncSession, order: Order) -> Order:
    """Mark order as completed."""
    order.status = Order.STATUS_COMPLETED
    await db.flush()
    return order


async def get_all_orders(
    db: AsyncSession,
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0
) -> List[Order]:
    """Get all orders with optional status filter (for admin)."""
    query = select(Order).options(selectinload(Order.user))
    
    if status:
        query = query.where(Order.status == status)
    
    query = query.order_by(Order.created_at.desc()).limit(limit).offset(offset)
    
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_pending_orders(db: AsyncSession) -> List[Order]:
    """Get orders awaiting admin action."""
    result = await db.execute(
        select(Order)
        .where(Order.status == Order.STATUS_AWAITING_CONFIRMATION)
        .options(selectinload(Order.user))
        .order_by(Order.created_at.asc())
    )
    return list(result.scalars().all())


async def get_dashboard_stats(db: AsyncSession) -> dict:
    """Get dashboard statistics for admin."""
    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    
    # Today's orders count
    today_orders_result = await db.execute(
        select(func.count(Order.id)).where(Order.created_at >= today)
    )
    today_orders = today_orders_result.scalar() or 0
    
    # Today's revenue (only confirmed/completed orders)
    today_revenue_result = await db.execute(
        select(func.sum(Order.total_amount)).where(
            and_(
                Order.created_at >= today,
                Order.status.in_([
                    Order.STATUS_CONFIRMED,
                    Order.STATUS_IN_DELIVERY,
                    Order.STATUS_COMPLETED
                ])
            )
        )
    )
    today_revenue = today_revenue_result.scalar() or 0
    
    # Pending orders count
    pending_result = await db.execute(
        select(func.count(Order.id)).where(
            Order.status == Order.STATUS_AWAITING_CONFIRMATION
        )
    )
    pending_orders = pending_result.scalar() or 0
    
    # Total orders count
    total_result = await db.execute(select(func.count(Order.id)))
    total_orders = total_result.scalar() or 0
    
    return {
        "today_orders": today_orders,
        "today_revenue": today_revenue,
        "pending_orders": pending_orders,
        "total_orders": total_orders,
    }

