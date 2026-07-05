from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from app.deps import CurrentUser, DbSession
from app.models.finance import Budget, Category, Transaction
from app.schemas.finance import MONTH_PATTERN, BudgetOut, BudgetUpsert
from app.services.crud import get_owned

router = APIRouter(prefix="/budgets", tags=["budgets"])


def spent_by_category(db: DbSession, user_id: int, month: str) -> dict[int, int]:
    """Σ despesas por categoria no mês (para progresso de orçamento e dashboard)."""
    rows = db.execute(
        select(Transaction.category_id, func.sum(Transaction.amount_cents))
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            func.strftime("%Y-%m", Transaction.date) == month,
        )
        .group_by(Transaction.category_id)
    ).all()
    return {category_id: total for category_id, total in rows if category_id is not None}


@router.get("", response_model=list[BudgetOut])
def list_budgets(
    current_user: CurrentUser,
    db: DbSession,
    month: str = Query(pattern=MONTH_PATTERN),
) -> list[BudgetOut]:
    budgets = db.scalars(
        select(Budget).where(Budget.user_id == current_user.id).order_by(Budget.id)
    ).all()
    spent = spent_by_category(db, current_user.id, month)
    result = []
    for budget in budgets:
        out = BudgetOut.model_validate(budget)
        out.spent_cents = spent.get(budget.category_id, 0)
        result.append(out)
    return result


@router.put("", response_model=BudgetOut)
def upsert_budget(
    payload: BudgetUpsert, current_user: CurrentUser, db: DbSession
) -> Budget:
    category = get_owned(db, Category, current_user.id, payload.category_id)
    if category.type != "expense":
        raise HTTPException(status_code=400, detail="category_type_mismatch")

    budget = db.scalar(
        select(Budget).where(
            Budget.user_id == current_user.id, Budget.category_id == payload.category_id
        )
    )
    if budget is None:
        budget = Budget(user_id=current_user.id, **payload.model_dump())
        db.add(budget)
    else:
        budget.monthly_limit_cents = payload.monthly_limit_cents
    db.commit()
    db.refresh(budget)
    return budget


@router.delete("/{budget_id}", status_code=204)
def delete_budget(budget_id: int, current_user: CurrentUser, db: DbSession) -> None:
    budget = get_owned(db, Budget, current_user.id, budget_id)
    db.delete(budget)
    db.commit()
