"""
Cart API endpoints.
"""
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.api.deps import CurrentUser, DbSession
from app.services import cart as cart_service
from app.services import menu as menu_service

router = APIRouter()


# Request/Response schemas
class CartItemResponse(BaseModel):
    """Cart item response schema."""
    id: int
    menu_item_id: int
    name_uz: str
    price: int
    quantity: int
    subtotal: int
    image_url: Optional[str]


class CartResponse(BaseModel):
    """Full cart response schema."""
    items: List[CartItemResponse]
    total: int
    item_count: int


class AddToCartRequest(BaseModel):
    """Add to cart request schema."""
    menu_item_id: int
    quantity: int = Field(default=1, ge=1, le=99)


class UpdateCartRequest(BaseModel):
    """Update cart item request schema."""
    menu_item_id: int
    quantity: int = Field(ge=0, le=99)


@router.get("", response_model=CartResponse)
async def get_cart(user: CurrentUser, db: DbSession):
    """
    Get the current user's cart.
    """
    cart_items = await cart_service.get_cart_items(db, user)
    
    items = [
        CartItemResponse(
            id=item.id,
            menu_item_id=item.menu_item_id,
            name_uz=item.menu_item.name_uz,
            price=item.menu_item.price,
            quantity=item.quantity,
            subtotal=item.menu_item.price * item.quantity,
            image_url=item.menu_item.image_url
        )
        for item in cart_items
        if item.menu_item.is_active and item.menu_item.is_available
    ]
    
    total = sum(item.subtotal for item in items)
    item_count = sum(item.quantity for item in items)
    
    return CartResponse(
        items=items,
        total=total,
        item_count=item_count
    )


@router.post("/add", response_model=CartItemResponse)
async def add_to_cart(
    request: AddToCartRequest,
    user: CurrentUser,
    db: DbSession
):
    """
    Add an item to cart.
    """
    # Check if item exists and is available
    menu_item = await menu_service.get_available_item_by_id(db, request.menu_item_id)
    if not menu_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot topilmadi yoki mavjud emas"
        )
    
    cart_item = await cart_service.add_to_cart(
        db, user, menu_item, request.quantity
    )
    
    return CartItemResponse(
        id=cart_item.id,
        menu_item_id=cart_item.menu_item_id,
        name_uz=cart_item.menu_item.name_uz,
        price=cart_item.menu_item.price,
        quantity=cart_item.quantity,
        subtotal=cart_item.menu_item.price * cart_item.quantity,
        image_url=cart_item.menu_item.image_url
    )


@router.put("/update", response_model=Optional[CartItemResponse])
async def update_cart_item(
    request: UpdateCartRequest,
    user: CurrentUser,
    db: DbSession
):
    """
    Update cart item quantity. Setting quantity to 0 removes the item.
    """
    cart_item = await cart_service.update_cart_quantity(
        db, user, request.menu_item_id, request.quantity
    )
    
    if not cart_item:
        return None
    
    return CartItemResponse(
        id=cart_item.id,
        menu_item_id=cart_item.menu_item_id,
        name_uz=cart_item.menu_item.name_uz,
        price=cart_item.menu_item.price,
        quantity=cart_item.quantity,
        subtotal=cart_item.menu_item.price * cart_item.quantity,
        image_url=cart_item.menu_item.image_url
    )


@router.delete("/remove/{menu_item_id}")
async def remove_from_cart(
    menu_item_id: int,
    user: CurrentUser,
    db: DbSession
):
    """
    Remove an item from cart.
    """
    removed = await cart_service.remove_from_cart(db, user, menu_item_id)
    if not removed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mahsulot savatda topilmadi"
        )
    return {"message": "Mahsulot savatdan o'chirildi"}


@router.delete("/clear")
async def clear_cart(user: CurrentUser, db: DbSession):
    """
    Clear all items from cart.
    """
    count = await cart_service.clear_cart(db, user)
    return {"message": f"{count} ta mahsulot savatdan o'chirildi"}

