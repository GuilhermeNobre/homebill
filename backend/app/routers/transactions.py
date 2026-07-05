import csv
import io
from datetime import date

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import Select, func, or_, select

from app.deps import CurrentUser, DbSession
from app.models.finance import Account, Category, Transaction
from app.schemas.finance import (
    TransactionCreate,
    TransactionOut,
    TransactionPage,
    TransactionType,
    TransactionUpdate,
)
from app.services.crud import get_owned

router = APIRouter(prefix="/transactions", tags=["transactions"])


def _month_bounds(month: str) -> tuple[date, date]:
    try:
        year, mon = int(month[:4]), int(month[5:7])
        start = date(year, mon, 1)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="invalid_month") from exc
    end = date(year + 1, 1, 1) if mon == 12 else date(year, mon + 1, 1)
    return start, end


def _validate_links(
    db: DbSession,
    user_id: int,
    *,
    type_: str,
    account_id: int,
    category_id: int | None,
    transfer_account_id: int | None,
) -> tuple[int | None, int | None]:
    """Confere ownership/consistência; retorna (category_id, transfer_account_id) normalizados."""
    get_owned(db, Account, user_id, account_id)
    if type_ == "transfer":
        if not transfer_account_id or transfer_account_id == account_id:
            raise HTTPException(status_code=400, detail="invalid_transfer_account")
        get_owned(db, Account, user_id, transfer_account_id)
        return None, transfer_account_id
    if category_id is not None:
        category = get_owned(db, Category, user_id, category_id)
        if category.type != type_:
            raise HTTPException(status_code=400, detail="category_type_mismatch")
    return category_id, None


def _filtered_query(
    user_id: int,
    month: str | None,
    date_from: date | None,
    date_to: date | None,
    account_id: int | None,
    category_id: int | None,
    type_: TransactionType | None,
    q: str | None,
) -> Select[tuple[Transaction]]:
    query = select(Transaction).where(Transaction.user_id == user_id)
    if month:
        start, end = _month_bounds(month)
        query = query.where(Transaction.date >= start, Transaction.date < end)
    if date_from:
        query = query.where(Transaction.date >= date_from)
    if date_to:
        query = query.where(Transaction.date <= date_to)
    if account_id:
        query = query.where(
            or_(
                Transaction.account_id == account_id,
                Transaction.transfer_account_id == account_id,
            )
        )
    if category_id:
        query = query.where(Transaction.category_id == category_id)
    if type_:
        query = query.where(Transaction.type == type_)
    if q:
        query = query.where(Transaction.description.ilike(f"%{q}%"))
    return query


@router.get("", response_model=TransactionPage)
def list_transactions(
    current_user: CurrentUser,
    db: DbSession,
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    date_from: date | None = None,
    date_to: date | None = None,
    account_id: int | None = None,
    category_id: int | None = None,
    type: TransactionType | None = None,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
) -> TransactionPage:
    query = _filtered_query(
        current_user.id, month, date_from, date_to, account_id, category_id, type, q
    )
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    items = db.scalars(
        query.order_by(Transaction.date.desc(), Transaction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return TransactionPage(
        items=[TransactionOut.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=TransactionOut, status_code=201)
def create_transaction(
    payload: TransactionCreate, current_user: CurrentUser, db: DbSession
) -> Transaction:
    category_id, transfer_account_id = _validate_links(
        db,
        current_user.id,
        type_=payload.type,
        account_id=payload.account_id,
        category_id=payload.category_id,
        transfer_account_id=payload.transfer_account_id,
    )
    transaction = Transaction(
        user_id=current_user.id,
        **payload.model_dump() | {
            "category_id": category_id,
            "transfer_account_id": transfer_account_id,
        },
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


@router.patch("/{transaction_id}", response_model=TransactionOut)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> Transaction:
    transaction = get_owned(db, Transaction, current_user.id, transaction_id)
    updates = payload.model_dump(exclude_unset=True)
    effective = {
        "type_": updates.get("type", transaction.type),
        "account_id": updates.get("account_id", transaction.account_id),
        "category_id": updates.get("category_id", transaction.category_id),
        "transfer_account_id": updates.get(
            "transfer_account_id", transaction.transfer_account_id
        ),
    }
    category_id, transfer_account_id = _validate_links(db, current_user.id, **effective)
    updates["category_id"] = category_id
    updates["transfer_account_id"] = transfer_account_id
    for field, value in updates.items():
        setattr(transaction, field, value)
    db.commit()
    db.refresh(transaction)
    return transaction


@router.delete("/{transaction_id}", status_code=204)
def delete_transaction(
    transaction_id: int, current_user: CurrentUser, db: DbSession
) -> None:
    transaction = get_owned(db, Transaction, current_user.id, transaction_id)
    db.delete(transaction)
    db.commit()


CSV_HEADERS = {
    "pt-BR": ["data", "tipo", "descricao", "conta", "categoria", "conta_destino", "valor"],
    "en": ["date", "type", "description", "account", "category", "to_account", "amount"],
}


@router.get("/export")
def export_transactions(
    current_user: CurrentUser,
    db: DbSession,
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    date_from: date | None = None,
    date_to: date | None = None,
    account_id: int | None = None,
    category_id: int | None = None,
    type: TransactionType | None = None,
    q: str | None = None,
) -> Response:
    query = _filtered_query(
        current_user.id, month, date_from, date_to, account_id, category_id, type, q
    )
    items = db.scalars(query.order_by(Transaction.date, Transaction.id)).all()

    accounts = {
        acc.id: acc.name
        for acc in db.scalars(select(Account).where(Account.user_id == current_user.id))
    }
    categories = {
        cat.id: cat.name
        for cat in db.scalars(select(Category).where(Category.user_id == current_user.id))
    }

    is_ptbr = current_user.locale == "pt-BR"
    delimiter = ";" if is_ptbr else ","
    headers = CSV_HEADERS["pt-BR" if is_ptbr else "en"]

    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=delimiter, lineterminator="\r\n")
    writer.writerow(headers)
    for item in items:
        amount = f"{item.amount_cents / 100:.2f}"
        if is_ptbr:
            amount = amount.replace(".", ",")
        writer.writerow(
            [
                item.date.isoformat(),
                item.type,
                item.description,
                accounts.get(item.account_id, ""),
                categories.get(item.category_id, "") if item.category_id else "",
                accounts.get(item.transfer_account_id, "")
                if item.transfer_account_id
                else "",
                amount,
            ]
        )

    filename = f"homebill-{month}.csv" if month else "homebill-transactions.csv"
    return Response(
        content="\ufeff" + buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
