"""
Admin API endpoints for category management.
"""
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import AdminUser, DbSession
from db.models import Category

router = APIRouter()


# Request/Response schemas
class CategoryCreate(BaseModel):
    """Create category request."""
    name_uz: str
    image_url: Optional[str] = None
    sort_order: int = 0


class CategoryUpdate(BaseModel):
    """Update category request."""
    name_uz: Optional[str] = None
    image_url: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class CategoryResponse(BaseModel):
    """Category response schema."""
    id: int
    name_uz: str
    image_url: Optional[str]
    sort_order: int
    is_active: bool
    item_count: int
    
    class Config:
        from_attributes = True


@router.get("", response_model=List[CategoryResponse])
async def list_categories(admin: AdminUser, db: DbSession):
    """
    List all categories (including inactive) for admin.
    """
    result = await db.execute(
        select(Category)
        .options(selectinload(Category.menu_items))
        .order_by(Category.sort_order, Category.id)
    )
    categories = result.scalars().all()
    
    return [
        CategoryResponse(
            id=cat.id,
            name_uz=cat.name_uz,
            image_url=cat.image_url,
            sort_order=cat.sort_order,
            is_active=cat.is_active,
            item_count=len([i for i in cat.menu_items if i.is_active])
        )
        for cat in categories
    ]


@router.get("/{category_id}", response_model=CategoryResponse)
async def get_category(category_id: int, admin: AdminUser, db: DbSession):
    """
    Get a specific category.
    """
    result = await db.execute(
        select(Category)
        .where(Category.id == category_id)
        .options(selectinload(Category.menu_items))
    )
    category = result.scalar_one_or_none()
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kategoriya topilmadi"
        )
    
    return CategoryResponse(
        id=category.id,
        name_uz=category.name_uz,
        image_url=category.image_url,
        sort_order=category.sort_order,
        is_active=category.is_active,
        item_count=len([i for i in category.menu_items if i.is_active])
    )


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    data: CategoryCreate,
    admin: AdminUser,
    db: DbSession
):
    """
    Create a new category.
    """
    category = Category(
        name_uz=data.name_uz,
        image_url=data.image_url,
        sort_order=data.sort_order
    )
    db.add(category)
    await db.flush()
    
    return CategoryResponse(
        id=category.id,
        name_uz=category.name_uz,
        image_url=category.image_url,
        sort_order=category.sort_order,
        is_active=category.is_active,
        item_count=0
    )


@router.put("/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: int,
    data: CategoryUpdate,
    admin: AdminUser,
    db: DbSession
):
    """
    Update a category.
    """
    result = await db.execute(
        select(Category)
        .where(Category.id == category_id)
        .options(selectinload(Category.menu_items))
    )
    category = result.scalar_one_or_none()
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kategoriya topilmadi"
        )
    
    if data.name_uz is not None:
        category.name_uz = data.name_uz
    if data.image_url is not None:
        category.image_url = data.image_url
    if data.sort_order is not None:
        category.sort_order = data.sort_order
    if data.is_active is not None:
        category.is_active = data.is_active
    
    await db.flush()
    
    return CategoryResponse(
        id=category.id,
        name_uz=category.name_uz,
        image_url=category.image_url,
        sort_order=category.sort_order,
        is_active=category.is_active,
        item_count=len([i for i in category.menu_items if i.is_active])
    )


@router.delete("/{category_id}")
async def delete_category(category_id: int, admin: AdminUser, db: DbSession):
    """
    Delete a category permanently.
    Only allows deletion of categories with 0 items.
    """
    result = await db.execute(
        select(Category)
        .where(Category.id == category_id)
        .options(selectinload(Category.menu_items))
    )
    category = result.scalar_one_or_none()
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kategoriya topilmadi"
        )
    
    # Check if category has any items
    active_items = [item for item in category.menu_items if item.is_active]
    if len(active_items) > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bu kategoriyada {len(active_items)} ta mahsulot bor. Avval barcha mahsulotlarni o'chiring."
        )
    
    # Delete the category (only if it has no items)
    await db.delete(category)
    await db.commit()
    
    return {"message": "Kategoriya o'chirildi"}

