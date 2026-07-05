.PHONY: dev-back dev-front test lint migrate build seed-demo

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

# Cria o usuário demo@homebill.app com dados de exemplo
seed-demo:
	cd backend && uv run python -m app.seed_demo
