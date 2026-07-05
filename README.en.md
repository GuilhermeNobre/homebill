# Homebill

**Your personal finance hub, on your own machine.**

Homebill is an open source personal finance tracker that runs as a web server: register your bank accounts, income and expenses, recurring bills (water, power, internet, rent…), budgets per category — and follow everything on a dashboard showing your total balance.

> 🇧🇷 [Versão em português](README.md)

## Status

🚧 Under active development (v1).

## Stack

- **Backend**: Python + FastAPI + SQLAlchemy + SQLite
- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Deploy**: Docker (single container)

## Development

Requirements: [uv](https://docs.astral.sh/uv/) and Node.js ≥ 20.

```bash
# API (terminal 1) — http://localhost:8000
make dev-back

# Frontend (terminal 2) — http://localhost:5173
make dev-front

# Tests and lint
make test
make lint
```

Full installation docs will ship with v1.

## License

[MIT](LICENSE)
