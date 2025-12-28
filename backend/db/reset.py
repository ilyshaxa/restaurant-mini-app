"""
Database reset script - drops all tables and recreates them.
Run with: python -m db.reset
"""
import asyncio
import sys
from pathlib import Path

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import text

from db.base import engine, init_db, close_db
from db.models import Base


async def reset_database():
    """Drop all tables and recreate them."""
    print("Resetting database...")
    
    async with engine.begin() as conn:
        # Drop all tables
        print("Dropping all tables...")
        await conn.run_sync(Base.metadata.drop_all)
        
        # Recreate all tables
        print("Creating all tables...")
        await conn.run_sync(Base.metadata.create_all)
    
    print("Database reset complete!")
    await close_db()


if __name__ == "__main__":
    asyncio.run(reset_database())

