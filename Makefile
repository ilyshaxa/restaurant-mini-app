# Restaurant Mini App - Development Commands
.PHONY: dev dev-build dev-down dev-logs seed db-reset db-seed db-reset-seed shell-backend shell-frontend clean

# Start development environment
dev:
	docker compose -f docker-compose.dev.yml up

# Build and start development environment
dev-build:
	docker compose -f docker-compose.dev.yml up --build

# Stop development environment
dev-down:
	docker compose -f docker-compose.dev.yml down

# View logs
dev-logs:
	docker compose -f docker-compose.dev.yml logs -f

# Seed the database
seed:
	docker compose -f docker-compose.dev.yml exec backend python -m db.seed

# Reset the database (drops and recreates all tables)
db-reset:
	docker compose -f docker-compose.dev.yml exec backend python -m db.reset

# Seed the database with initial data
db-seed:
	docker compose -f docker-compose.dev.yml exec backend python -m db.seed

# Reset and seed the database in one command
db-reset-seed:
	docker compose -f docker-compose.dev.yml exec backend python -m db.reset
	docker compose -f docker-compose.dev.yml exec backend python -m db.seed

# Shell into backend container
shell-backend:
	docker compose -f docker-compose.dev.yml exec backend bash

# Shell into frontend container  
shell-frontend:
	docker compose -f docker-compose.dev.yml exec frontend sh

# Clean everything (including volumes)
clean:
	docker compose -f docker-compose.dev.yml down -v
	docker system prune -f

# Production build
prod-build:
	docker compose up --build -d

# Production down
prod-down:
	docker compose down

db-connect:
	docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d restaurant
