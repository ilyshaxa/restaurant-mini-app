"""
Admin API endpoints for order management.
"""
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.api.deps import AdminUser, DbSession
from app.services import order as order_service
from app.services.telegram import (
    notify_user_order_confirmed,
    notify_user_order_rejected,
    notify_user_request_new_receipt,
    notify_user_tracking_link,
)
from db.models import Order

router = APIRouter()


# Response schemas
class OrderItemSnapshot(BaseModel):
    """Order item snapshot."""
    id: int
    name_uz: str
    price: int
    quantity: int
    subtotal: int


class OrderUserInfo(BaseModel):
    """Order user info."""
    telegram_id: int
    username: Optional[str]
    first_name: Optional[str]
    last_name: Optional[str]
    phone_number: Optional[str]


class AdminOrderResponse(BaseModel):
    """Order response for admin."""
    id: int
    user: OrderUserInfo
    status: str
    total_amount: int
    items: List[OrderItemSnapshot]
    receipt_file_path: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    address_text: Optional[str]
    tracking_link: Optional[str]
    rejection_reason: Optional[str]
    created_at: str
    updated_at: str


class DashboardResponse(BaseModel):
    """Dashboard statistics response."""
    today_orders: int
    today_revenue: int
    pending_orders: int
    total_orders: int


class RejectRequest(BaseModel):
    """Reject order request."""
    reason: Optional[str] = None


class TrackingLinkRequest(BaseModel):
    """Add tracking link request."""
    tracking_link: str


def order_to_admin_response(order: Order) -> AdminOrderResponse:
    """Convert order to admin response."""
    items = [
        OrderItemSnapshot(**item)
        for item in order.items_snapshot.get("items", [])
    ]
    
    return AdminOrderResponse(
        id=order.id,
        user=OrderUserInfo(
            telegram_id=order.user.telegram_id,
            username=order.user.username,
            first_name=order.user.first_name,
            last_name=order.user.last_name,
            phone_number=order.user.phone_number
        ),
        status=order.status,
        total_amount=order.total_amount,
        items=items,
        receipt_file_path=order.receipt_file_path,
        latitude=order.latitude,
        longitude=order.longitude,
        address_text=order.address_text,
        tracking_link=order.tracking_link,
        rejection_reason=order.rejection_reason,
        created_at=order.created_at.isoformat(),
        updated_at=order.updated_at.isoformat()
    )


@router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard(admin: AdminUser, db: DbSession):
    """
    Get dashboard statistics.
    """
    stats = await order_service.get_dashboard_stats(db)
    return DashboardResponse(**stats)


@router.get("", response_model=List[AdminOrderResponse])
async def list_orders(
    admin: AdminUser,
    db: DbSession,
    status_filter: Optional[str] = None,
    limit: int = 50,
    offset: int = 0
):
    """
    List all orders with optional status filter.
    """
    orders = await order_service.get_all_orders(
        db, status=status_filter, limit=limit, offset=offset
    )
    return [order_to_admin_response(order) for order in orders]


@router.get("/pending", response_model=List[AdminOrderResponse])
async def list_pending_orders(admin: AdminUser, db: DbSession):
    """
    List orders awaiting confirmation.
    """
    orders = await order_service.get_pending_orders(db)
    return [order_to_admin_response(order) for order in orders]


@router.get("/{order_id}", response_model=AdminOrderResponse)
async def get_order(order_id: int, admin: AdminUser, db: DbSession):
    """
    Get a specific order.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    return order_to_admin_response(order)


@router.post("/{order_id}/confirm")
async def confirm_order(order_id: int, admin: AdminUser, db: DbSession):
    """
    Confirm an order and request location from customer.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    if order.status != Order.STATUS_AWAITING_CONFIRMATION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu buyurtmani tasdiqlab bo'lmaydi"
        )
    
    order = await order_service.update_order_status(
        db, order, Order.STATUS_AWAITING_LOCATION, admin
    )
    
    # Notify customer
    await notify_user_order_confirmed(order.user, order)
    
    return {"message": "Buyurtma tasdiqlandi", "status": order.status}


@router.post("/{order_id}/reject")
async def reject_order(
    order_id: int,
    request: RejectRequest,
    admin: AdminUser,
    db: DbSession
):
    """
    Reject an order.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    # Can reject any order except already completed or rejected
    if order.status in [Order.STATUS_COMPLETED, Order.STATUS_REJECTED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu buyurtmani rad etib bo'lmaydi"
        )
    
    # Set default reason based on order status
    reason = request.reason
    if not reason:
        if order.status == Order.STATUS_AWAITING_CONFIRMATION:
            reason = "Admin tomonidan rad etildi"
        else:
            reason = "Admin tomonidan bekor qilindi"
    
    order = await order_service.reject_order(db, order, reason, admin)
    
    # Notify customer
    await notify_user_order_rejected(order.user, order, reason)
    
    return {"message": "Buyurtma rad etildi", "status": order.status}


@router.post("/{order_id}/request-receipt")
async def request_new_receipt(order_id: int, admin: AdminUser, db: DbSession):
    """
    Request a clearer receipt photo from customer.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    if order.status != Order.STATUS_AWAITING_CONFIRMATION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu buyurtma uchun yangi chek so'rab bo'lmaydi"
        )
    
    # Reset to awaiting receipt
    order = await order_service.update_order_status(
        db, order, Order.STATUS_AWAITING_RECEIPT
    )
    order.receipt_file_path = None
    await db.flush()
    
    # Notify customer
    await notify_user_request_new_receipt(order.user, order)
    
    return {"message": "Yangi chek so'rovi yuborildi"}


@router.post("/{order_id}/tracking")
async def add_tracking_link(
    order_id: int,
    request: TrackingLinkRequest,
    admin: AdminUser,
    db: DbSession
):
    """
    Add tracking link to an order.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    if order.status not in [Order.STATUS_CONFIRMED, Order.STATUS_IN_DELIVERY]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu buyurtmaga havola qo'shib bo'lmaydi"
        )
    
    order = await order_service.add_tracking_link(db, order, request.tracking_link)
    
    # Notify customer
    await notify_user_tracking_link(order.user, order)
    
    return {"message": "Kuzatish havolasi yuborildi"}


@router.post("/{order_id}/complete")
async def complete_order(order_id: int, admin: AdminUser, db: DbSession):
    """
    Mark order as completed.
    """
    order = await order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    if order.status == Order.STATUS_COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buyurtma allaqachon yakunlangan"
        )
    
    order = await order_service.complete_order(db, order)
    
    return {"message": "Buyurtma yakunlandi", "status": order.status}

