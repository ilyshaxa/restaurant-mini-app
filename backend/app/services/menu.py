"""
Menu service for category and item operations.
"""
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from db.models import Category, MenuItem


async def get_active_categories(db: AsyncSession) -> List[Category]:
    """Get all active categories ordered by sort_order."""
    result = await db.execute(
        select(Category)
        .where(Category.is_active == True)
        .order_by(Category.sort_order, Category.id)
    )
    return list(result.scalars().all())


async def get_category_by_id(db: AsyncSession, category_id: int) -> Optional[Category]:
    """Get a category by ID."""
    result = await db.execute(
        select(Category).where(Category.id == category_id)
    )
    return result.scalar_one_or_none()


class CategoryWithItems:
    """Simple data class to hold category and items without SQLAlchemy relationships."""
    def __init__(self, category: Category, items: List[MenuItem]):
        self.id = category.id
        self.name_uz = category.name_uz
        self.image_url = category.image_url
        self.menu_items = items


async def get_categories_with_items(db: AsyncSession) -> List[CategoryWithItems]:
    """
    Get all active categories with their available items.
    Only returns items that are both active (not soft-deleted) and available (in stock).
    
    Returns CategoryWithItems objects to avoid SQLAlchemy relationship modification issues.
    """
    # Get all active categories
    cat_result = await db.execute(
        select(Category)
        .where(Category.is_active == True)
        .order_by(Category.sort_order, Category.id)
    )
    categories = list(cat_result.scalars().all())
    
    if not categories:
        return []
    
    # Get all available and active items for these categories
    cat_ids = [cat.id for cat in categories]
    items_result = await db.execute(
        select(MenuItem)
        .where(
            MenuItem.category_id.in_(cat_ids),
            MenuItem.is_active == True,
            MenuItem.is_available == True
        )
        .order_by(MenuItem.sort_order, MenuItem.id)
    )
    items = list(items_result.scalars().all())
    
    # Group items by category_id
    items_by_category = {}
    for item in items:
        if item.category_id not in items_by_category:
            items_by_category[item.category_id] = []
        items_by_category[item.category_id].append(item)
    
    # Create CategoryWithItems objects (not SQLAlchemy objects, so no relationship issues)
    result = []
    for category in categories:
        category_items = items_by_category.get(category.id, [])
        result.append(CategoryWithItems(category, category_items))
    
    return result


async def get_available_items_by_category(
    db: AsyncSession, 
    category_id: int
) -> List[MenuItem]:
    """Get all available and active items in a category."""
    result = await db.execute(
        select(MenuItem)
        .where(
            MenuItem.category_id == category_id,
            MenuItem.is_active == True,
            MenuItem.is_available == True
        )
        .order_by(MenuItem.sort_order, MenuItem.id)
    )
    return list(result.scalars().all())


async def get_item_by_id(db: AsyncSession, item_id: int) -> Optional[MenuItem]:
    """Get a menu item by ID."""
    result = await db.execute(
        select(MenuItem).where(MenuItem.id == item_id)
    )
    return result.scalar_one_or_none()


async def get_available_item_by_id(db: AsyncSession, item_id: int) -> Optional[MenuItem]:
    """Get an available and active menu item by ID."""
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.is_active == True,
            MenuItem.is_available == True
        )
    )
    return result.scalar_one_or_none()

