"""
Public menu API endpoints.
"""
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.api.deps import DbSession
from app.services import menu as menu_service

router = APIRouter()


# Response schemas
class MenuItemResponse(BaseModel):
    """Menu item response schema."""
    id: int
    name_uz: str
    description_uz: Optional[str]
    price: int
    image_url: Optional[str]
    
    class Config:
        from_attributes = True


class CategoryResponse(BaseModel):
    """Category response schema."""
    id: int
    name_uz: str
    image_url: Optional[str]
    
    class Config:
        from_attributes = True


class CategoryWithItemsResponse(BaseModel):
    """Category with items response schema."""
    id: int
    name_uz: str
    image_url: Optional[str]
    items: List[MenuItemResponse]
    
    class Config:
        from_attributes = True


class MenuResponse(BaseModel):
    """Full menu response schema."""
    categories: List[CategoryWithItemsResponse]


@router.get("", response_model=MenuResponse)
async def get_menu(db: DbSession):
    """
    Get the full menu with all active categories and available items.
    """
    categories = await menu_service.get_categories_with_items(db)
    
    return MenuResponse(
        categories=[
            CategoryWithItemsResponse(
                id=cat.id,
                name_uz=cat.name_uz,
                image_url=cat.image_url,
                items=[
                    MenuItemResponse(
                        id=item.id,
                        name_uz=item.name_uz,
                        description_uz=item.description_uz,
                        price=item.price,
                        image_url=item.image_url
                    )
                    for item in cat.menu_items  # CategoryWithItems has menu_items as a simple list
                ]
            )
            for cat in categories
        ]
    )


@router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(db: DbSession):
    """
    Get all active categories.
    """
    categories = await menu_service.get_active_categories(db)
    return [
        CategoryResponse(
            id=cat.id,
            name_uz=cat.name_uz,
            image_url=cat.image_url
        )
        for cat in categories
    ]


@router.get("/category/{category_id}", response_model=List[MenuItemResponse])
async def get_category_items(category_id: int, db: DbSession):
    """
    Get all available items in a category.
    """
    category = await menu_service.get_category_by_id(db, category_id)
    if not category or not category.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kategoriya topilmadi"
        )
    
    items = await menu_service.get_available_items_by_category(db, category_id)
    return [
        MenuItemResponse(
            id=item.id,
            name_uz=item.name_uz,
            description_uz=item.description_uz,
            price=item.price,
            image_url=item.image_url
        )
        for item in items
    ]


@router.get("/item/{item_id}", response_model=MenuItemResponse)
async def get_item(item_id: int, db: DbSession):
    """
    Get a specific menu item.
    """
    item = await menu_service.get_available_item_by_id(db, item_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi"
        )
    
    return MenuItemResponse(
        id=item.id,
        name_uz=item.name_uz,
        description_uz=item.description_uz,
        price=item.price,
        image_url=item.image_url
    )

