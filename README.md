# Restaurant Mini App

Telegram Mini App for ordering food with admin panel for menu management.

## Features

### Customer Features
- Browse menu by categories
- Add items to cart
- Checkout with payment card info
- Upload payment receipt photo
- Send delivery location
- Track order status

### Admin Features
- View dashboard with statistics
- Manage categories (add/edit/delete)
- Manage menu items (add/edit/delete/toggle stock)
- View and manage orders
- Confirm/reject payments
- Send tracking links

## Tech Stack

**Backend:**
- Python 3.11+
- FastAPI
- SQLAlchemy 2.0 (async)
- PostgreSQL
- aiogram 3.x (Telegram bot)

**Frontend:**
- React 18
- TypeScript
- Vite
- Tailwind CSS
- Zustand (state management)
- React Query
- @telegram-apps/sdk-react

## Project Structure

```
restaurant-mini-app/
├── backend/
│   ├── app/
│   │   ├── api/           # API endpoints
│   │   ├── bot/           # Telegram bot handlers
│   │   ├── core/          # Auth and utilities
│   │   ├── services/      # Business logic
│   │   ├── config.py      # Configuration
│   │   └── main.py        # FastAPI app
│   ├── db/
│   │   ├── base.py        # Database connection
│   │   ├── models.py      # SQLAlchemy models
│   │   └── seed.py        # Sample data
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/           # API client
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom hooks
│   │   ├── pages/         # Page components
│   │   ├── store/         # Zustand stores
│   │   ├── App.tsx        # Customer app
│   │   └── AdminApp.tsx   # Admin app
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── nginx.conf
└── README.md
```

## Local Development

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 16+
- Telegram Bot Token (from @BotFather)

### Backend Setup

1. Create virtual environment:
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/Mac
# or
.\venv\Scripts\activate   # Windows
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Create `.env` file:
```env
BOT_TOKEN=your_bot_token
ADMIN_IDS=123456789,987654321
ADMIN_CHAT_ID=123456789
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/restaurant
CARD_NUMBER=8600123456789012
CARD_HOLDER=FIRSTNAME LASTNAME
WEBAPP_URL=https://your-domain.com
SECRET_KEY=your-secret-key
```

4. Create database:
```bash
createdb restaurant
```

5. Seed sample data:
```bash
python -m db.seed
```

6. Run the server:
```bash
uvicorn app.main:app --reload
```

### Frontend Setup

1. Install dependencies:
```bash
cd frontend
npm install
```

2. Run development server:
```bash
npm run dev
```

3. Open http://localhost:5173

### Testing with Telegram

For local development, you need to expose your local server via HTTPS. Options:
- Use [ngrok](https://ngrok.com/): `ngrok http 5173`
- Use [localtunnel](https://localtunnel.github.io/www/)
- Use Telegram's test environment

## Deployment

### Docker Compose (Recommended)

1. Create `.env` file in project root:
```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=restaurant

BOT_TOKEN=your_bot_token
ADMIN_IDS=123456789
ADMIN_CHAT_ID=123456789
CARD_NUMBER=8600123456789012
CARD_HOLDER=FIRSTNAME LASTNAME
WEBAPP_URL=https://restaurant.example.com
SECRET_KEY=your-super-secret-key
```

2. Build and run:
```bash
docker-compose up -d
```

3. Seed the database:
```bash
docker-compose exec backend python -m db.seed
```

### Production with SSL

1. Update `nginx.conf` with your domain
2. Uncomment HTTPS server block
3. Set up Let's Encrypt:
```bash
docker-compose --profile production up -d
docker run -it --rm \
  -v ./certbot/conf:/etc/letsencrypt \
  -v ./certbot/www:/var/www/certbot \
  certbot/certbot certonly --webroot \
  --webroot-path=/var/www/certbot \
  -d restaurant.example.com
```

4. Reload nginx:
```bash
docker-compose exec nginx nginx -s reload
```

### VPS with systemd

1. Install dependencies on your VPS
2. Clone the repository
3. Set up the backend:
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

4. Create systemd service `/etc/systemd/system/restaurant-bot.service`:
```ini
[Unit]
Description=Restaurant Bot
After=network.target postgresql.service

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/restaurant/backend
Environment="PATH=/var/www/restaurant/backend/venv/bin"
EnvironmentFile=/var/www/restaurant/backend/.env
ExecStart=/var/www/restaurant/backend/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

5. Enable and start:
```bash
sudo systemctl enable restaurant-bot
sudo systemctl start restaurant-bot
```

## Bot Commands

- `/start` - Opens customer Mini App
- `/admin` - Opens admin Mini App (admins only)
- `/help` - Show help message

## API Endpoints

### Public
- `GET /api/menu` - Get full menu
- `GET /api/cart` - Get cart
- `POST /api/cart/add` - Add to cart
- `POST /api/orders` - Create order
- `POST /api/upload/receipt/{id}` - Upload receipt

### Admin
- `GET /api/admin/dashboard` - Dashboard stats
- `GET /api/admin/categories` - List categories
- `POST /api/admin/items` - Create item
- `PATCH /api/admin/items/{id}/stock` - Toggle stock
- `POST /api/admin/orders/{id}/confirm` - Confirm order

## License

MIT

