"""
FastAPI application entry point.
"""
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.api import menu, cart, orders, upload
from app.api.admin import categories as admin_categories
from app.api.admin import items as admin_items
from app.api.admin import orders as admin_orders
from app.bot.loader import bot, dp, start_bot, stop_bot
from db.base import init_db, close_db

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    # Startup
    await init_db()
    
    # Create upload directories
    upload_dir = Path(settings.UPLOAD_DIR)
    (upload_dir / "receipts").mkdir(parents=True, exist_ok=True)
    (upload_dir / "menu").mkdir(parents=True, exist_ok=True)
    
    # Start bot in background
    print("[MAIN] Creating bot task...")
    bot_task = asyncio.create_task(start_bot())
    print("[MAIN] Bot task created, waiting for startup...")
    
    # Give bot a moment to start
    await asyncio.sleep(1)
    print("[MAIN] Lifespan startup complete")
    
    yield
    
    # Shutdown
    await stop_bot()
    bot_task.cancel()
    try:
        await bot_task
    except asyncio.CancelledError:
        pass
    await close_db()


app = FastAPI(
    title="Restaurant Mini App API",
    description="API for the Restaurant ordering Telegram Mini App",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration for Mini App
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Mini Apps can come from various Telegram domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for uploads
upload_path = Path(settings.UPLOAD_DIR)
if upload_path.exists():
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include routers
app.include_router(menu.router, prefix="/api/menu", tags=["Menu"])
app.include_router(cart.router, prefix="/api/cart", tags=["Cart"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(upload.router, prefix="/api/upload", tags=["Upload"])

# Admin routers
app.include_router(admin_categories.router, prefix="/api/admin/categories", tags=["Admin - Categories"])
app.include_router(admin_items.router, prefix="/api/admin/items", tags=["Admin - Items"])
app.include_router(admin_orders.router, prefix="/api/admin/orders", tags=["Admin - Orders"])


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok"}


@app.get("/api/config")
async def get_public_config():
    """Get public configuration for the frontend."""
    return {
        "card_number": settings.CARD_NUMBER,
        "card_holder": settings.CARD_HOLDER,
    }

