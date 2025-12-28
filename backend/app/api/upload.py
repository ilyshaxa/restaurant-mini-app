"""
File upload API endpoints.
"""
import os
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from PIL import Image

from app.api.deps import CurrentUser, DbSession, AppSettings
from app.services import order as order_service
from app.services.telegram import notify_admin_receipt
from db.models import Order

router = APIRouter()

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_SIZE = (1920, 1920)  # Max dimensions for resizing


def validate_image(file: UploadFile) -> None:
    """Validate uploaded image file."""
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fayl nomi ko'rsatilmagan"
        )
    
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ruxsat etilmagan fayl turi. Faqat: {', '.join(ALLOWED_EXTENSIONS)}"
        )


async def save_image(
    file: UploadFile,
    upload_dir: str,
    subfolder: str,
    max_size: int
) -> str:
    """Save and optionally resize an uploaded image."""
    # Create unique filename
    ext = Path(file.filename).suffix.lower()
    filename = f"{uuid.uuid4().hex}{ext}"
    
    # Create directory structure
    date_folder = datetime.now().strftime("%Y/%m")
    folder_path = Path(upload_dir) / subfolder / date_folder
    folder_path.mkdir(parents=True, exist_ok=True)
    
    file_path = folder_path / filename
    
    # Read file content
    content = await file.read()
    
    if len(content) > max_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fayl hajmi juda katta"
        )
    
    # Save and resize image
    try:
        # Write to temp file first
        temp_path = file_path.with_suffix(".tmp")
        with open(temp_path, "wb") as f:
            f.write(content)
        
        # Open with PIL and resize if needed
        with Image.open(temp_path) as img:
            # Convert to RGB if necessary (for PNG with transparency)
            if img.mode in ("RGBA", "P"):
                img = img.convert("RGB")
            
            # Resize if too large
            if img.width > MAX_IMAGE_SIZE[0] or img.height > MAX_IMAGE_SIZE[1]:
                img.thumbnail(MAX_IMAGE_SIZE, Image.Resampling.LANCZOS)
            
            # Save as JPEG for smaller file size
            final_path = file_path.with_suffix(".jpg")
            img.save(final_path, "JPEG", quality=85, optimize=True)
        
        # Remove temp file
        os.unlink(temp_path)
        
        # Return relative path
        return str(final_path.relative_to(upload_dir))
        
    except Exception as e:
        # Clean up on error
        if temp_path.exists():
            os.unlink(temp_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Faylni saqlashda xatolik: {str(e)}"
        )


@router.post("/receipt/{order_id}")
async def upload_receipt(
    order_id: int,
    file: UploadFile = File(...),
    user: CurrentUser = None,
    db: DbSession = None,
    settings: AppSettings = None
):
    """
    Upload payment receipt for an order.
    """
    # Validate file
    validate_image(file)
    
    # Get order
    order = await order_service.get_user_order_by_id(db, user, order_id)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyurtma topilmadi"
        )
    
    # Check order status
    if order.status != Order.STATUS_AWAITING_RECEIPT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hozir chek yuborib bo'lmaydi"
        )
    
    # Save image
    relative_path = await save_image(
        file,
        settings.UPLOAD_DIR,
        "receipts",
        settings.MAX_UPLOAD_SIZE
    )
    
    # Update order
    order = await order_service.add_receipt_to_order(
        db, order, relative_path
    )
    
    # Notify admin
    await notify_admin_receipt(order, user, relative_path, settings.UPLOAD_DIR)
    
    return {
        "message": "Chek qabul qilindi. Tasdiqlashni kuting.",
        "order_id": order.id,
        "status": order.status
    }

