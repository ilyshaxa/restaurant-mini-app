"""
Cart service for shopping cart operations.
"""
from typing import List, Optional

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from db.models import CartItem, MenuItem, User


async def get_cart_items(db: AsyncSession, user: User) -> List[CartItem]:
    """Get all cart items for a user with menu item details."""
    result = await db.execute(
        select(CartItem)
        .where(CartItem.user_id == user.id)
        .options(selectinload(CartItem.menu_item))
        .order_by(CartItem.created_at)
    )
    return list(result.scalars().all())


async def get_cart_item(
    db: AsyncSession, 
    user: User, 
    menu_item_id: int
) -> Optional[CartItem]:
    """Get a specific cart item."""
    result = await db.execute(
        select(CartItem)
        .where(
            CartItem.user_id == user.id,
            CartItem.menu_item_id == menu_item_id
        )
        .options(selectinload(CartItem.menu_item))
    )
    return result.scalar_one_or_none()


async def add_to_cart(
    db: AsyncSession,
    user: User,
    menu_item: MenuItem,
    quantity: int = 1
) -> CartItem:
    """Add an item to cart or increase quantity if already exists."""
    existing = await get_cart_item(db, user, menu_item.id)
    
    if existing:
        existing.quantity += quantity
        await db.flush()
        return existing
    
    cart_item = CartItem(
        user_id=user.id,
        menu_item_id=menu_item.id,
        quantity=quantity
    )
    db.add(cart_item)
    await db.flush()
    
    # Load the menu_item relationship
    await db.refresh(cart_item, ["menu_item"])
    return cart_item


async def update_cart_quantity(
    db: AsyncSession,
    user: User,
    menu_item_id: int,
    quantity: int
) -> Optional[CartItem]:
    """Update the quantity of a cart item."""
    cart_item = await get_cart_item(db, user, menu_item_id)
    
    if not cart_item:
        return None
    
    if quantity <= 0:
        await db.delete(cart_item)
        await db.flush()
        return None
    
    cart_item.quantity = quantity
    await db.flush()
    return cart_item


async def remove_from_cart(
    db: AsyncSession,
    user: User,
    menu_item_id: int
) -> bool:
    """Remove an item from cart."""
    result = await db.execute(
        delete(CartItem).where(
            CartItem.user_id == user.id,
            CartItem.menu_item_id == menu_item_id
        )
    )
    await db.flush()
    return result.rowcount > 0


async def clear_cart(db: AsyncSession, user: User) -> int:
    """Clear all items from user's cart. Returns number of items removed."""
    result = await db.execute(
        delete(CartItem).where(CartItem.user_id == user.id)
    )
    await db.flush()
    return result.rowcount


async def get_cart_total(db: AsyncSession, user: User) -> int:
    """Calculate the total price of all items in cart."""
    cart_items = await get_cart_items(db, user)
    return sum(item.menu_item.price * item.quantity for item in cart_items)


async def get_cart_count(db: AsyncSession, user: User) -> int:
    """Get the total number of items in cart."""
    cart_items = await get_cart_items(db, user)
    return sum(item.quantity for item in cart_items)

