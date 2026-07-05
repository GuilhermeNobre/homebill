"""Popula um usuário de demonstração com dados de exemplo.

Uso: cd backend && uv run python -m app.seed_demo
Idempotente: se o usuário demo já existe, não faz nada.
"""

from datetime import date, timedelta

from sqlalchemy import select

from app.database import SessionLocal
from app.models.finance import Account, Bill, Budget, Category, Transaction
from app.models.user import User
from app.security import hash_password
from app.services.seed import seed_default_categories

DEMO_EMAIL = "demo@homebill.app"
DEMO_PASSWORD = "demo1234"  # noqa: S105 — usuário de demonstração


def month_str(day: date) -> str:
    return day.strftime("%Y-%m")


def run() -> None:
    db = SessionLocal()
    try:
        if db.scalar(select(User).where(User.email == DEMO_EMAIL)):
            print(f"Usuário demo já existe ({DEMO_EMAIL}) — nada a fazer.")
            return

        user = User(
            email=DEMO_EMAIL,
            name="Casa Demo",
            password_hash=hash_password(DEMO_PASSWORD),
            locale="pt-BR",
            currency="BRL",
        )
        db.add(user)
        db.flush()
        seed_default_categories(db, user)
        db.flush()

        categories = {
            (cat.name, cat.type): cat
            for cat in db.scalars(select(Category).where(Category.user_id == user.id))
        }

        corrente = Account(
            user_id=user.id, name="Conta corrente", type="checking",
            initial_balance_cents=250_000, color="#47705b",
        )
        poupanca = Account(
            user_id=user.id, name="Poupança", type="savings",
            initial_balance_cents=1_200_000, color="#4e7d8c",
        )
        carteira = Account(
            user_id=user.id, name="Carteira", type="cash",
            initial_balance_cents=8_000, color="#c99a3c",
        )
        db.add_all([corrente, poupanca, carteira])
        db.flush()

        today = date.today()

        def tx(months_ago: int, day: int, type_: str, amount: int, desc: str,
               cat: tuple[str, str] | None, account: Account = corrente) -> Transaction:
            when = (today.replace(day=15) - timedelta(days=30 * months_ago)).replace(
                day=min(day, 28)
            )
            return Transaction(
                user_id=user.id,
                account_id=account.id,
                category_id=categories[cat].id if cat else None,
                type=type_,
                amount_cents=amount,
                date=when,
                description=desc,
            )

        entries: list[Transaction] = []
        for months_ago in range(3, -1, -1):
            entries += [
                tx(months_ago, 5, "income", 620_000, "Salário", ("Salário", "income")),
                tx(months_ago, 12, "expense", 185_000, "Aluguel", ("Moradia", "expense")),
                tx(months_ago, 8, "expense", 92_000, "Mercado do mês", ("Alimentação", "expense")),
                tx(months_ago, 18, "expense", 24_000, "Combustível", ("Transporte", "expense")),
                tx(months_ago, 20, "expense", 45_900, "Fatura do cartão",
                   ("Cartão de crédito", "expense")),
                tx(months_ago, 22, "expense", 12_500, "Cinema e pizza", ("Lazer", "expense")),
            ]
        entries.append(
            Transaction(
                user_id=user.id, account_id=corrente.id, category_id=None,
                type="transfer", amount_cents=100_000, date=today.replace(day=6),
                description="Guardando na poupança", transfer_account_id=poupanca.id,
            )
        )
        db.add_all(entries)

        start = month_str(today.replace(day=1) - timedelta(days=90))
        db.add_all([
            Bill(user_id=user.id, name="Aluguel",
                 category_id=categories[("Moradia", "expense")].id,
                 expected_amount_cents=185_000, due_day=12, recurrence="monthly",
                 start_month=start),
            Bill(user_id=user.id, name="Luz",
                 category_id=categories[("Moradia", "expense")].id,
                 expected_amount_cents=22_000, due_day=15, recurrence="monthly",
                 start_month=start),
            Bill(user_id=user.id, name="Internet",
                 category_id=categories[("Assinaturas", "expense")].id,
                 expected_amount_cents=11_990, due_day=20, recurrence="monthly",
                 start_month=start),
            Bill(user_id=user.id, name="IPTU",
                 category_id=categories[("Moradia", "expense")].id,
                 expected_amount_cents=98_000, due_day=10, recurrence="yearly",
                 due_month=3, start_month=start),
        ])

        db.add_all([
            Budget(user_id=user.id,
                   category_id=categories[("Alimentação", "expense")].id,
                   monthly_limit_cents=110_000),
            Budget(user_id=user.id,
                   category_id=categories[("Lazer", "expense")].id,
                   monthly_limit_cents=30_000),
            Budget(user_id=user.id,
                   category_id=categories[("Transporte", "expense")].id,
                   monthly_limit_cents=40_000),
        ])

        db.commit()
        print(f"Usuário demo criado: {DEMO_EMAIL} / senha: {DEMO_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    run()
