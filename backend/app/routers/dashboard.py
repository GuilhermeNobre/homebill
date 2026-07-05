
from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.deps import CurrentUser, DbSession
from app.models.finance import Account, Bill, BillOccurrence, Budget, Category, Transaction
from app.routers.bills import _to_occurrence_out
from app.routers.budgets import spent_by_category
from app.schemas.finance import MONTH_PATTERN, BudgetOut, OccurrenceOut, TransactionOut
from app.services.balances import account_balance_deltas
from app.services.bills import ensure_occurrences

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


class DashboardAccount(BaseModel):
    id: int
    name: str
    color: str | None
    balance_cents: int


class CategorySpend(BaseModel):
    category_id: int | None
    name: str | None
    color: str | None
    amount_cents: int


class MonthFlow(BaseModel):
    month: str
    income_cents: int
    expense_cents: int


class DashboardOut(BaseModel):
    total_balance_cents: int
    accounts: list[DashboardAccount]
    month_income_cents: int
    month_expense_cents: int
    by_category: list[CategorySpend]
    history: list[MonthFlow]
    upcoming_bills: list[OccurrenceOut]
    budgets: list[BudgetOut]
    recent_transactions: list[TransactionOut]


def _shift_month(month: str, delta: int) -> str:
    year, mon = int(month[:4]), int(month[5:7])
    total = year * 12 + (mon - 1) + delta
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


@router.get("", response_model=DashboardOut)
def get_dashboard(
    current_user: CurrentUser,
    db: DbSession,
    month: str = Query(pattern=MONTH_PATTERN),
) -> DashboardOut:
    user_id = current_user.id

    # Saldos
    accounts = db.scalars(
        select(Account)
        .where(Account.user_id == user_id, Account.archived.is_(False))
        .order_by(Account.name)
    ).all()
    deltas = account_balance_deltas(db, user_id)
    dash_accounts = [
        DashboardAccount(
            id=account.id,
            name=account.name,
            color=account.color,
            balance_cents=account.initial_balance_cents + deltas.get(account.id, 0),
        )
        for account in accounts
    ]

    # Fluxo mensal (mês atual + 5 anteriores)
    months = [_shift_month(month, offset) for offset in range(-5, 1)]
    month_expr = func.strftime("%Y-%m", Transaction.date)
    flow_rows = db.execute(
        select(month_expr, Transaction.type, func.sum(Transaction.amount_cents))
        .where(
            Transaction.user_id == user_id,
            Transaction.type.in_(["income", "expense"]),
            month_expr.in_(months),
        )
        .group_by(month_expr, Transaction.type)
    ).all()
    flows = {(row[0], row[1]): row[2] for row in flow_rows}
    history = [
        MonthFlow(
            month=item,
            income_cents=flows.get((item, "income"), 0),
            expense_cents=flows.get((item, "expense"), 0),
        )
        for item in months
    ]
    current = history[-1]

    # Despesas por categoria no mês
    spent = spent_by_category(db, user_id, month)
    categories = {
        category.id: category
        for category in db.scalars(select(Category).where(Category.user_id == user_id))
    }
    uncategorized = db.scalar(
        select(func.coalesce(func.sum(Transaction.amount_cents), 0)).where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.category_id.is_(None),
            month_expr == month,
        )
    )
    by_category = [
        CategorySpend(
            category_id=category_id,
            name=categories[category_id].name if category_id in categories else None,
            color=categories[category_id].color if category_id in categories else None,
            amount_cents=amount,
        )
        for category_id, amount in spent.items()
    ]
    if uncategorized:
        by_category.append(
            CategorySpend(category_id=None, name=None, color=None, amount_cents=uncategorized)
        )
    by_category.sort(key=lambda item: item.amount_cents, reverse=True)

    # Contas a pagar do mês (pendentes primeiro, por vencimento)
    ensure_occurrences(db, user_id, month)
    occurrence_rows = db.execute(
        select(BillOccurrence, Bill)
        .join(Bill, BillOccurrence.bill_id == Bill.id)
        .where(Bill.user_id == user_id, BillOccurrence.reference_month == month)
        .order_by(
            BillOccurrence.status.desc(),  # "pending" > "paid"
            BillOccurrence.due_date,
        )
    ).all()
    upcoming = [_to_occurrence_out(occurrence, bill) for occurrence, bill in occurrence_rows]

    # Orçamentos com progresso
    budgets = []
    for budget in db.scalars(select(Budget).where(Budget.user_id == user_id)):
        out = BudgetOut.model_validate(budget)
        out.spent_cents = spent.get(budget.category_id, 0)
        budgets.append(out)

    # Últimos lançamentos
    recent = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == user_id)
        .order_by(Transaction.date.desc(), Transaction.id.desc())
        .limit(6)
    ).all()

    return DashboardOut(
        total_balance_cents=sum(account.balance_cents for account in dash_accounts),
        accounts=dash_accounts,
        month_income_cents=current.income_cents,
        month_expense_cents=current.expense_cents,
        by_category=by_category,
        history=history,
        upcoming_bills=upcoming,
        budgets=budgets,
        recent_transactions=[TransactionOut.model_validate(item) for item in recent],
    )
