"""
Database seed script with sample menu data.
Run with: python -m db.seed
"""
import asyncio
import sys
from pathlib import Path

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import select

from db.base import async_session_maker, init_db
from db.models import Category, MenuItem


# Sample menu data in Uzbek
CATEGORIES = [
    {
        "name_uz": "Asosiy taomlar",
        "sort_order": 1,
        "items": [
            {
                "name_uz": "Klassik burger",
                "description_uz": "An'anaviy burger, xantal sous va mayonez bilan",
                "price": 18000,
                "sort_order": 1,
            },
            {
                "name_uz": "Pishloqli burger",
                "description_uz": "Eritilgan pishloq va xantal sous bilan",
                "price": 22000,
                "sort_order": 2,
            },
            {
                "name_uz": "BBQ burger",
                "description_uz": "BBQ sousi, piyoz halqalari va xantal bilan",
                "price": 25000,
                "sort_order": 3,
            },
            {
                "name_uz": "Mega burger",
                "description_uz": "Ikki tadan kotlet, pishloq, bekon va barcha souslar",
                "price": 35000,
                "sort_order": 4,
            },
            {
                "name_uz": "Veggie burger",
                "description_uz": "O'simlik asosidagi kotlet, sabzavotlar bilan",
                "price": 20000,
                "sort_order": 5,
            },
        ]
    },
    {
        "name_uz": "Ichimliklar",
        "sort_order": 2,
        "items": [
            {
                "name_uz": "Coca-Cola 0.5L",
                "description_uz": None,
                "price": 8000,
                "sort_order": 1,
            },
            {
                "name_uz": "Fanta 0.5L",
                "description_uz": None,
                "price": 8000,
                "sort_order": 2,
            },
            {
                "name_uz": "Sprite 0.5L",
                "description_uz": None,
                "price": 8000,
                "sort_order": 3,
            },
            {
                "name_uz": "Mineral suv 0.5L",
                "description_uz": None,
                "price": 5000,
                "sort_order": 4,
            },
            {
                "name_uz": "Limonad",
                "description_uz": "Uy limonadi, yalpiz va limon bilan",
                "price": 12000,
                "sort_order": 5,
            },
        ]
    },
    {
        "name_uz": "Qo'shimchalar",
        "sort_order": 3,
        "items": [
            {
                "name_uz": "Kartoshka fri",
                "description_uz": "Tuzlangan kartoshka fri, ketchup bilan",
                "price": 15000,
                "sort_order": 1,
            },
            {
                "name_uz": "Piyoz halqalari",
                "description_uz": "Qarsildoq piyoz halqalari",
                "price": 12000,
                "sort_order": 2,
            },
            {
                "name_uz": "Nachos",
                "description_uz": "Tortilla chipslari, pishloq sousi bilan",
                "price": 18000,
                "sort_order": 3,
            },
            {
                "name_uz": "Kolslo salat",
                "description_uz": "Yangi karam salatasi",
                "price": 8000,
                "sort_order": 4,
            },
        ]
    },
    {
        "name_uz": "Souslar",
        "sort_order": 4,
        "items": [
            {
                "name_uz": "Ketchup",
                "description_uz": None,
                "price": 2000,
                "sort_order": 1,
            },
            {
                "name_uz": "Mayonez",
                "description_uz": None,
                "price": 2000,
                "sort_order": 2,
            },
            {
                "name_uz": "Xantal sous",
                "description_uz": None,
                "price": 3000,
                "sort_order": 3,
            },
            {
                "name_uz": "BBQ sous",
                "description_uz": None,
                "price": 3000,
                "sort_order": 4,
            },
            {
                "name_uz": "Achchiq sous",
                "description_uz": None,
                "price": 3000,
                "sort_order": 5,
            },
        ]
    },
]


async def seed_database():
    """Seed the database with sample data."""
    await init_db()
    
    async with async_session_maker() as db:
        # Check if data already exists
        result = await db.execute(select(Category))
        existing = result.scalars().first()
        
        if existing:
            print("Database already has data. Skipping seed.")
            return
        
        print("Seeding database...")
        
        for cat_data in CATEGORIES:
            # Create category
            category = Category(
                name_uz=cat_data["name_uz"],
                sort_order=cat_data["sort_order"]
            )
            db.add(category)
            await db.flush()
            
            print(f"  Created category: {category.name_uz}")
            
            # Create items
            for item_data in cat_data["items"]:
                item = MenuItem(
                    category_id=category.id,
                    name_uz=item_data["name_uz"],
                    description_uz=item_data["description_uz"],
                    price=item_data["price"],
                    sort_order=item_data["sort_order"]
                )
                db.add(item)
                print(f"    Created item: {item.name_uz} - {item.price} so'm")
        
        await db.commit()
        print("\nDatabase seeded successfully!")


if __name__ == "__main__":
    asyncio.run(seed_database())

