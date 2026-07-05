.PHONY: dev-back dev-front test lint migrate build

# Sobe a API em modo de desenvolvimento (http://localhost:8000)
dev-back:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

# Sobe o frontend em modo de desenvolvimento (http://localhost:5173)
dev-front:
	cd frontend && npm run dev

test:
	cd backend && uv run pytest

lint:
	cd backend && uv run ruff check app tests
	cd frontend && npm run lint

migrate:
	cd backend && uv run alembic upgrade head

build:
	cd frontend && npm run build
