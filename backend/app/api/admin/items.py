"""
Admin API endpoints for menu item management.
"""
import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from PIL import Image
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import AdminUser, AppSettings, DbSession
from db.models import Category, MenuItem

router = APIRouter()


# Request/Response schemas
class MenuItemCreate(BaseModel):
    """Create menu item request."""
    category_id: int
    name_uz: str
    description_uz: Optional[str] = None
    price: int
    sort_order: int = 0


class MenuItemUpdate(BaseModel):
    """Update menu item request."""
    category_id: Optional[int] = None
    name_uz: Optional[str] = None
    description_uz: Optional[str] = None
    price: Optional[int] = None
    image_url: Optional[str] = None
    is_available: Optional[bool] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = None


class MenuItemResponse(BaseModel):
    """Menu item response schema."""
    id: int
    category_id: int
    category_name: Optional[str] = None
    name_uz: str
    description_uz: Optional[str]
    price: int
    image_url: Optional[str]
    is_available: bool
    is_active: bool
    sort_order: int
    
    class Config:
        from_attributes = True


class StockToggleRequest(BaseModel):
    """Stock toggle request."""
    is_available: bool


@router.get("", response_model=List[MenuItemResponse])
async def list_items(
    admin: AdminUser,
    db: DbSession,
    category_id: Optional[int] = None
):
    """
    List all active menu items for admin (excluding soft-deleted items).
    Shows all items regardless of availability status (is_available).
    Optionally filter by category.
    """
    # Only show items that are not soft-deleted (is_active == True)
    query = select(MenuItem).where(MenuItem.is_active == True).order_by(MenuItem.sort_order, MenuItem.id)
    
    if category_id:
        query = query.where(MenuItem.category_id == category_id)
    
    result = await db.execute(query)
    items = result.scalars().all()
    
    # Get category names
    cat_ids = set(item.category_id for item in items)
    if cat_ids:
        cat_result = await db.execute(
            select(Category).where(Category.id.in_(cat_ids))
        )
        categories = {cat.id: cat.name_uz for cat in cat_result.scalars().all()}
    else:
        categories = {}
    
    return [
        MenuItemResponse(
            id=item.id,
            category_id=item.category_id,
            category_name=categories.get(item.category_id),
            name_uz=item.name_uz,
            description_uz=item.description_uz,
            price=item.price,
            image_url=item.image_url,
            is_available=item.is_available,
            is_active=item.is_active,
            sort_order=item.sort_order
        )
        for item in items
    ]


@router.get("/{item_id}", response_model=MenuItemResponse)
async def get_item(item_id: int, admin: AdminUser, db: DbSession):
    """
    Get a specific menu item (only if not soft-deleted).
    """
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.is_active == True  # Only return if not soft-deleted
        )
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    # Get category name
    cat_result = await db.execute(
        select(Category).where(Category.id == item.category_id)
    )
    category = cat_result.scalar_one_or_none()
    
    return MenuItemResponse(
        id=item.id,
        category_id=item.category_id,
        category_name=category.name_uz if category else None,
        name_uz=item.name_uz,
        description_uz=item.description_uz,
        price=item.price,
        image_url=item.image_url,
        is_available=item.is_available,
        is_active=item.is_active,
        sort_order=item.sort_order
    )


@router.post("", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
async def create_item(
    data: MenuItemCreate,
    admin: AdminUser,
    db: DbSession
):
    """
    Create a new menu item.
    """
    # Verify category exists
    cat_result = await db.execute(
        select(Category).where(Category.id == data.category_id)
    )
    category = cat_result.scalar_one_or_none()
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kategoriya topilmadi"
        )
    
    item = MenuItem(
        category_id=data.category_id,
        name_uz=data.name_uz,
        description_uz=data.description_uz,
        price=data.price,
        sort_order=data.sort_order
    )
    db.add(item)
    await db.flush()
    
    return MenuItemResponse(
        id=item.id,
        category_id=item.category_id,
        category_name=category.name_uz,
        name_uz=item.name_uz,
        description_uz=item.description_uz,
        price=item.price,
        image_url=item.image_url,
        is_available=item.is_available,
        is_active=item.is_active,
        sort_order=item.sort_order
    )


@router.put("/{item_id}", response_model=MenuItemResponse)
async def update_item(
    item_id: int,
    data: MenuItemUpdate,
    admin: AdminUser,
    db: DbSession
):
    """
    Update a menu item (only if not soft-deleted).
    """
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.is_active == True  # Only allow updating non-deleted items
        )
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    if data.category_id is not None:
        # Verify new category exists
        cat_result = await db.execute(
            select(Category).where(Category.id == data.category_id)
        )
        if not cat_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Kategoriya topilmadi"
            )
        item.category_id = data.category_id
    
    if data.name_uz is not None:
        item.name_uz = data.name_uz
    if data.description_uz is not None:
        item.description_uz = data.description_uz
    if data.price is not None:
        item.price = data.price
    if data.image_url is not None:
        item.image_url = data.image_url
    if data.is_available is not None:
        item.is_available = data.is_available
    # Note: is_active should only be changed via delete endpoint, not here
    # We don't allow updating is_active through this endpoint to prevent accidental soft-deletes
    if data.sort_order is not None:
        item.sort_order = data.sort_order
    
    await db.commit()
    
    # Get category name
    cat_result = await db.execute(
        select(Category).where(Category.id == item.category_id)
    )
    category = cat_result.scalar_one_or_none()
    
    return MenuItemResponse(
        id=item.id,
        category_id=item.category_id,
        category_name=category.name_uz if category else None,
        name_uz=item.name_uz,
        description_uz=item.description_uz,
        price=item.price,
        image_url=item.image_url,
        is_available=item.is_available,
        is_active=item.is_active,
        sort_order=item.sort_order
    )


@router.patch("/{item_id}/stock")
async def toggle_stock(
    item_id: int,
    data: StockToggleRequest,
    admin: AdminUser,
    db: DbSession
):
    """
    Toggle item availability (in stock / out of stock).
    Only changes is_available, never touches is_active.
    Only works on items that are not soft-deleted.
    """
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.is_active == True  # Only allow toggling stock for non-deleted items
        )
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    # Only update is_available, never touch is_active
    item.is_available = data.is_available
    await db.commit()
    
    status_text = "Mavjud" if data.is_available else "Tugagan"
    return {"message": f"Mahsulot holati: {status_text}"}


@router.delete("/{item_id}")
async def delete_item(item_id: int, admin: AdminUser, db: DbSession):
    """
    Soft delete a menu item (set is_active to False).
    This hides the item from both admin and client views.
    """
    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.is_active == True  # Only allow deleting items that aren't already deleted
        )
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    # Soft delete: set is_active to False
    # Item remains in DB but won't be visible to anyone
    item.is_active = False
    await db.commit()
    
    return {"message": "Mahsulot o'chirildi"}


@router.post("/{item_id}/image")
async def upload_item_image(
    item_id: int,
    file: UploadFile = File(...),
    admin: AdminUser = None,
    db: DbSession = None,
    settings: AppSettings = None
):
    """
    Upload image for a menu item.
    """
    # Validate file
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fayl nomi ko'rsatilmagan"
        )
    
    ext = Path(file.filename).suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ruxsat etilmagan fayl turi"
        )
    
    # Get item
    result = await db.execute(
        select(MenuItem).where(MenuItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    # Save image
    filename = f"{uuid.uuid4().hex}.jpg"
    folder_path = Path(settings.UPLOAD_DIR) / "menu"
    folder_path.mkdir(parents=True, exist_ok=True)
    
    file_path = folder_path / filename
    
    try:
        content = await file.read()
        
        # Write temp file
        temp_path = file_path.with_suffix(".tmp")
        with open(temp_path, "wb") as f:
            f.write(content)
        
        # Process with PIL
        with Image.open(temp_path) as img:
            if img.mode in ("RGBA", "P"):
                img = img.convert("RGB")
            
            # Resize to reasonable size
            max_size = (800, 800)
            if img.width > max_size[0] or img.height > max_size[1]:
                img.thumbnail(max_size, Image.Resampling.LANCZOS)
            
            img.save(file_path, "JPEG", quality=85, optimize=True)
        
        os.unlink(temp_path)
        
        # Update item
        relative_path = f"menu/{filename}"
        item.image_url = f"/uploads/{relative_path}"
        await db.flush()
        
        return {"message": "Rasm yuklandi", "image_url": item.image_url}
        
    except Exception as e:
        if temp_path.exists():
            os.unlink(temp_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Rasmni saqlashda xatolik: {str(e)}"
        )

