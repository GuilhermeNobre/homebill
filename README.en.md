# Homebill

**Your personal finance hub, on your own machine.**

Homebill is an open source personal finance tracker that runs as a web server: register your bank accounts, income and expenses, recurring bills (water, power, internet, rent…), budgets per category — and follow everything on a dashboard showing your total balance. The interface is inspired by the Brazilian household ledger notebook: paper tones, banknote green and mono-spaced figures.

> 🇧🇷 [Versão em português](README.md)

## Features (v1)

- **Multi-user** — each person in the household gets their own login with fully isolated data; registration can be disabled once everyone is in.
- **Bank accounts** — checking, savings, cash, investment; balance computed from the initial balance + entries.
- **Transactions** — income, expenses and transfers between accounts, with month/account/category/type/search filters and CSV export.
- **Bills** — monthly, yearly or one-time fixed expenses; each month Homebill generates the occurrences and you settle them with one click (and get a PAID stamp).
- **Budgets** — monthly cap per category with a progress bar.
- **Dashboard** — total balance, money in × out, 6-month chart, expenses by category, upcoming bills and latest entries.
- **Extras** — dark mode, pt-BR + English, per-user currency.

## Install with Docker (recommended)

Requirement: Docker with the compose plugin.

```bash
git clone https://github.com/YOUR-USER/homebill.git
cd homebill

# Generate your own secret key
echo "HOMEBILL_SECRET_KEY=$(openssl rand -hex 32)" > .env

docker compose up --build -d
```

Open **http://localhost:8000**, create your user and you're set. The database lives in `./data/homebill.db` — backing up means copying that directory.

Once every member of the household has an account, disable public registration in `.env`:

```bash
HOMEBILL_ALLOW_REGISTRATION=false
```

and restart (`docker compose up -d`).

## Development

Requirements: [uv](https://docs.astral.sh/uv/) and Node.js ≥ 20.

```bash
# API (terminal 1) — http://localhost:8000
make migrate      # apply migrations (first run)
make dev-back

# Frontend (terminal 2) — http://localhost:5173
cd frontend && npm install && cd ..
make dev-front

# Tests and lint
make test
make lint
```

### Demo data

```bash
# in development
cd backend && uv run python -m app.seed_demo

# running via Docker
docker compose exec homebill uv run --no-sync python -m app.seed_demo
```

Creates the `demo@homebill.app` user (password `demo1234`) with sample accounts, transactions, bills and budgets.

## Configuration

Environment variables (`HOMEBILL_` prefix, see `.env.example`):

| Variable | Default | Description |
|---|---|---|
| `HOMEBILL_SECRET_KEY` | (dev) | Key that signs the JWT tokens — **change it in production** |
| `HOMEBILL_ALLOW_REGISTRATION` | `true` | Allow new user sign-ups |
| `HOMEBILL_DATA_DIR` | `./data` | SQLite database directory (`/data` in Docker) |
| `HOMEBILL_TOKEN_EXPIRE_DAYS` | `7` | Login validity, in days |

## How money is handled

- Every amount is an **integer in cents** in the database and API; formatting happens only at the UI edge, following the user's language and currency.
- Currency is **one per user** (BRL by default) and affects display only: spent US$ 5? Record what actually left your account (e.g. R$ 25). Automatic exchange rates are on the v2 roadmap.
- Credit card in v1 is simplified: card spending is recorded as a regular expense ("Credit card" category). Statements, closing dates and installments are planned for v2.

## Roadmap (v2)

- Credit card with statement, closing date and installments
- Currency conversion with automatic rates (AwesomeAPI / Brazilian Central Bank PTAX)
- OFX/CSV import
- Due-date notifications

## License

[MIT](LICENSE)
