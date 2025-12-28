"""
Order API endpoints.
"""
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.api.deps import CurrentUser, DbSession, AppSettings
from app.services import cart as cart_service
from app.services import order as order_service
from app.services.telegram import notify_admin_new_order
from db.models import Order

router = APIRouter()


# Response schemas
class OrderItemSnapshot(BaseModel):
    """Order item snapshot schema."""
    id: int
    name_uz: str
    price: int
    quantity: int
    subtotal: int


class OrderResponse(BaseModel):
    """Order response schema."""
    id: int
    status: str
    total_amount: int
    items: List[OrderItemSnapshot]
    receipt_uploaded: bool
    location_sent: bool
    tracking_link: Optional[str]
    rejection_reason: Optional[str]
    created_at: str
    
    class Config:
        from_attributes = True


class CreateOrderResponse(BaseModel):
    """Create order response with payment info."""
    order: OrderResponse
    payment_info: dict


class LocationRequest(BaseModel):
    """Location submission request."""
    latitude: float
    longitude: float
    address_text: Optional[str] = None


def order_to_response(order: Order) -> OrderResponse:
    """Convert Order model to response schema."""
    items = [
        OrderItemSnapshot(**item)
        for item in order.items_snapshot.get("items", [])
    ]
    
    return OrderResponse(
        id=order.id,
        status=order.status,
        total_amount=order.total_amount,
        items=items,
        receipt_uploaded=order.receipt_file_path is not None,
        location_sent=order.latitude is not None,
        tracking_link=order.tracking_link,
        rejection_reason=order.rejection_reason,
        created_at=order.created_at.isoformat()
    )


@router.post("", response_model=CreateOrderResponse)
async def create_order(
    user: CurrentUser,
    db: DbSession,
    settings: AppSettings
):
    """
    Create a new order from the user's cart.
    """
    # Check for existing active order
    active_order = await order_service.get_user_active_order(db, user)
    if active_order:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sizda faol buyurtma mavjud. Avval uni yakunlang."
        )
    
    # Get cart items
    cart_items = await cart_service.get_cart_items(db, user)
    if not cart_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Savatingiz bo'sh"
        )
    
    # Filter out unavailable items
    valid_items = [
        item for item in cart_items
        if item.menu_item.is_active and item.menu_item.is_available
    ]
    
    if not valid_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Savatdagi mahsulotlar mavjud emas"
        )
    
    # Create order
    order = await order_service.create_order_from_cart(db, user, valid_items)
    
    # Clear cart
    await cart_service.clear_cart(db, user)
    
    # Notify admin about new order
    await notify_admin_new_order(order, user)
    
    return CreateOrderResponse(
        order=order_to_response(order),
        payment_info={
            "card_number": settings.CARD_NUMBER,
            "card_holder": settings.CARD_HOLDER,
            "amount": order.total_amount
        }
    )


@router.get("/active", response_model=Optional[OrderResponse])
async def get_active_order(user: CurrentUser, db: DbSession):
    """
    Get the user's current active order.
    """
    order = await order_service.get_user_active_order(db, user)
    if not order:
        return None
    return order_to_response(order)


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(order_id: int, user: CurrentUser, db: DbSession):
    """
    Get a specific order by ID.
    """
    order = await order_service.get_user_order_by_id(db, user, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    return order_to_response(order)


@router.get("", response_model=List[OrderResponse])
async def get_orders(user: CurrentUser, db: DbSession):
    """
    Get user's order history.
    """
    orders = await order_service.get_user_orders(db, user)
    return [order_to_response(order) for order in orders]


@router.post("/{order_id}/location")
async def submit_location(
    order_id: int,
    location: LocationRequest,
    user: CurrentUser,
    db: DbSession
):
    """
    Submit delivery location for an order.
    """
    order = await order_service.get_user_order_by_id(db, user, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    if order.status != Order.STATUS_AWAITING_LOCATION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hozir joylashuv yuborib bo'lmaydi"
        )
    
    order = await order_service.add_location_to_order(
        db, order,
        latitude=location.latitude,
        longitude=location.longitude,
        address_text=location.address_text
    )
    
    # Notify admin about location
    from app.services.telegram import notify_admin_location
    await notify_admin_location(order, user)
    
    return {"message": "Joylashuv qabul qilindi", "order": order_to_response(order)}


@router.post("/{order_id}/cancel")
async def cancel_order(order_id: int, user: CurrentUser, db: DbSession):
    """
    Cancel an order (only if not yet confirmed).
    """
    order = await order_service.get_user_order_by_id(db, user, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    # Can only cancel before admin confirmation
    if order.status not in [
        Order.STATUS_PENDING,
        Order.STATUS_AWAITING_RECEIPT,
        Order.STATUS_AWAITING_CONFIRMATION
    ]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buyurtmani bekor qilib bo'lmaydi"
        )
    
    order = await order_service.reject_order(db, order, "Mijoz tomonidan bekor qilindi")
    
    return {"message": "Buyurtma bekor qilindi"}

