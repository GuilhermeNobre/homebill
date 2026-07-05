from datetime import date, datetime

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from app.deps import CurrentUser, DbSession
from app.models.finance import Account, Bill, BillOccurrence, Category, Transaction
from app.schemas.finance import (
    MONTH_PATTERN,
    BillCreate,
    BillOut,
    BillUpdate,
    OccurrenceOut,
    OccurrencePay,
    OccurrenceUpdate,
)
from app.services.bills import ensure_occurrences
from app.services.crud import get_owned

router = APIRouter(prefix="/bills", tags=["bills"])


def _check_category(db: DbSession, user_id: int, category_id: int | None) -> None:
    if category_id is None:
        return
    category = get_owned(db, Category, user_id, category_id)
    if category.type != "expense":
        raise HTTPException(status_code=400, detail="category_type_mismatch")


@router.get("", response_model=list[BillOut])
def list_bills(current_user: CurrentUser, db: DbSession) -> list[Bill]:
    return list(
        db.scalars(
            select(Bill).where(Bill.user_id == current_user.id).order_by(Bill.due_day, Bill.name)
        )
    )


@router.post("", response_model=BillOut, status_code=201)
def create_bill(payload: BillCreate, current_user: CurrentUser, db: DbSession) -> Bill:
    _check_category(db, current_user.id, payload.category_id)
    data = payload.model_dump()
    if data["recurrence"] == "yearly" and data["due_month"] is None:
        data["due_month"] = int(data["start_month"][5:7])
    bill = Bill(user_id=current_user.id, **data)
    db.add(bill)
    db.commit()
    db.refresh(bill)
    return bill


@router.patch("/{bill_id}", response_model=BillOut)
def update_bill(
    bill_id: int, payload: BillUpdate, current_user: CurrentUser, db: DbSession
) -> Bill:
    bill = get_owned(db, Bill, current_user.id, bill_id)
    updates = payload.model_dump(exclude_unset=True)
    if "category_id" in updates:
        _check_category(db, current_user.id, updates["category_id"])
    for field, value in updates.items():
        setattr(bill, field, value)
    if bill.recurrence == "yearly" and bill.due_month is None:
        bill.due_month = int(bill.start_month[5:7])
    db.commit()
    db.refresh(bill)
    return bill


@router.delete("/{bill_id}", status_code=204)
def delete_bill(bill_id: int, current_user: CurrentUser, db: DbSession) -> None:
    bill = get_owned(db, Bill, current_user.id, bill_id)
    db.delete(bill)
    db.commit()


def _to_occurrence_out(occurrence: BillOccurrence, bill: Bill) -> OccurrenceOut:
    out = OccurrenceOut.model_validate(occurrence)
    out.bill_name = bill.name
    out.category_id = bill.category_id
    return out


@router.get("/occurrences", response_model=list[OccurrenceOut])
def list_occurrences(
    current_user: CurrentUser,
    db: DbSession,
    month: str = Query(pattern=MONTH_PATTERN),
) -> list[OccurrenceOut]:
    ensure_occurrences(db, current_user.id, month)
    rows = db.execute(
        select(BillOccurrence, Bill)
        .join(Bill, BillOccurrence.bill_id == Bill.id)
        .where(Bill.user_id == current_user.id, BillOccurrence.reference_month == month)
        .order_by(BillOccurrence.due_date, Bill.name)
    ).all()
    return [_to_occurrence_out(occurrence, bill) for occurrence, bill in rows]


def _get_occurrence(
    db: DbSession, user_id: int, occurrence_id: int
) -> tuple[BillOccurrence, Bill]:
    row = db.execute(
        select(BillOccurrence, Bill)
        .join(Bill, BillOccurrence.bill_id == Bill.id)
        .where(BillOccurrence.id == occurrence_id, Bill.user_id == user_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="not_found")
    return row[0], row[1]


@router.patch("/occurrences/{occurrence_id}", response_model=OccurrenceOut)
def update_occurrence(
    occurrence_id: int,
    payload: OccurrenceUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> OccurrenceOut:
    occurrence, bill = _get_occurrence(db, current_user.id, occurrence_id)
    if occurrence.status == "paid":
        raise HTTPException(status_code=409, detail="occurrence_already_paid")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(occurrence, field, value)
    db.commit()
    db.refresh(occurrence)
    return _to_occurrence_out(occurrence, bill)


@router.post("/occurrences/{occurrence_id}/pay", response_model=OccurrenceOut)
def pay_occurrence(
    occurrence_id: int,
    payload: OccurrencePay,
    current_user: CurrentUser,
    db: DbSession,
) -> OccurrenceOut:
    occurrence, bill = _get_occurrence(db, current_user.id, occurrence_id)
    if occurrence.status == "paid":
        raise HTTPException(status_code=409, detail="occurrence_already_paid")
    get_owned(db, Account, current_user.id, payload.account_id)

    amount = payload.amount_cents or occurrence.amount_cents
    transaction = Transaction(
        user_id=current_user.id,
        account_id=payload.account_id,
        category_id=bill.category_id,
        type="expense",
        amount_cents=amount,
        date=payload.date or date.today(),
        description=bill.name,
    )
    db.add(transaction)
    db.flush()

    occurrence.status = "paid"
    occurrence.amount_cents = amount
    occurrence.paid_at = datetime.now()
    occurrence.transaction_id = transaction.id
    db.commit()
    db.refresh(occurrence)
    return _to_occurrence_out(occurrence, bill)


@router.post("/occurrences/{occurrence_id}/unpay", response_model=OccurrenceOut)
def unpay_occurrence(
    occurrence_id: int, current_user: CurrentUser, db: DbSession
) -> OccurrenceOut:
    occurrence, bill = _get_occurrence(db, current_user.id, occurrence_id)
    if occurrence.status != "paid":
        raise HTTPException(status_code=409, detail="occurrence_not_paid")
    if occurrence.transaction_id:
        transaction = db.get(Transaction, occurrence.transaction_id)
        if transaction is not None:
            db.delete(transaction)
    occurrence.status = "pending"
    occurrence.paid_at = None
    occurrence.transaction_id = None
    db.commit()
    db.refresh(occurrence)
    return _to_occurrence_out(occurrence, bill)
