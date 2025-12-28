"""
SQLAlchemy ORM models for the restaurant ordering system.
"""
from datetime import datetime
from typing import List, Optional

from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class User(Base):
    """Telegram user model."""
    
    __tablename__ = "users"
    
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    telegram_id: Mapped[int] = mapped_column(BigInteger, unique=True, nullable=False, index=True)
    username: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    first_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    last_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        server_default=func.now(),
        nullable=False
    )
    
    # Relationships
    cart_items: Mapped[List["CartItem"]] = relationship(
        "CartItem", 
        back_populates="user",
        cascade="all, delete-orphan"
    )
    orders: Mapped[List["Order"]] = relationship(
        "Order",
        back_populates="user",
        foreign_keys="Order.user_id",
        cascade="all, delete-orphan"
    )
    
    def __repr__(self) -> str:
        return f"<User(id={self.id}, telegram_id={self.telegram_id}, username={self.username})>"


class Category(Base):
    """Menu category model."""
    
    __tablename__ = "categories"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name_uz: Mapped[str] = mapped_column(String(255), nullable=False)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
    
    # Relationships
    menu_items: Mapped[List["MenuItem"]] = relationship(
        "MenuItem",
        back_populates="category",
        cascade="all, delete-orphan"
    )
    
    def __repr__(self) -> str:
        return f"<Category(id={self.id}, name_uz={self.name_uz})>"


class MenuItem(Base):
    """Menu item model."""
    
    __tablename__ = "menu_items"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    category_id: Mapped[int] = mapped_column(
        Integer, 
        ForeignKey("categories.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    name_uz: Mapped[str] = mapped_column(String(255), nullable=False)
    description_uz: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price: Mapped[int] = mapped_column(Integer, nullable=False)  # Price in smallest currency unit (tiyin)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)  # Stock status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)  # Soft delete
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
    
    # Relationships
    category: Mapped["Category"] = relationship("Category", back_populates="menu_items")
    cart_items: Mapped[List["CartItem"]] = relationship(
        "CartItem",
        back_populates="menu_item",
        cascade="all, delete-orphan"
    )
    
    def __repr__(self) -> str:
        return f"<MenuItem(id={self.id}, name_uz={self.name_uz}, price={self.price})>"


class CartItem(Base):
    """Shopping cart item model."""
    
    __tablename__ = "cart_items"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    menu_item_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    
    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="cart_items")
    menu_item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="cart_items")
    
    def __repr__(self) -> str:
        return f"<CartItem(id={self.id}, user_id={self.user_id}, menu_item_id={self.menu_item_id}, quantity={self.quantity})>"


class Order(Base):
    """Customer order model."""
    
    __tablename__ = "orders"
    
    # Order statuses
    STATUS_PENDING = "pending"
    STATUS_AWAITING_RECEIPT = "awaiting_receipt"
    STATUS_AWAITING_CONFIRMATION = "awaiting_confirmation"
    STATUS_AWAITING_LOCATION = "awaiting_location"
    STATUS_CONFIRMED = "confirmed"
    STATUS_IN_DELIVERY = "in_delivery"
    STATUS_COMPLETED = "completed"
    STATUS_REJECTED = "rejected"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    total_amount: Mapped[int] = mapped_column(Integer, nullable=False)  # Total in smallest currency unit
    status: Mapped[str] = mapped_column(
        String(50),
        default=STATUS_PENDING,
        nullable=False,
        index=True
    )
    
    # Snapshot of ordered items (stored as JSON for historical record)
    items_snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False)
    
    # Receipt information
    receipt_file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    receipt_telegram_file_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Delivery location
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    address_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Tracking
    tracking_link: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Rejection reason (if rejected)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Admin who confirmed/rejected the order
    confirmed_by: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    
    # Telegram message ID for the admin notification (for updating buttons)
    admin_message_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
    
    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="orders",
        foreign_keys=[user_id]
    )
    confirmed_by_user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[confirmed_by]
    )
    
    def __repr__(self) -> str:
        return f"<Order(id={self.id}, user_id={self.user_id}, status={self.status}, total={self.total_amount})>"
    
    @property
    def is_active(self) -> bool:
        """Check if order is still active (not completed or rejected)."""
        return self.status not in [self.STATUS_COMPLETED, self.STATUS_REJECTED]

