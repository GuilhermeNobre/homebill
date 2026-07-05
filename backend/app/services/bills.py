import calendar
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.finance import Bill, BillOccurrence


def due_date_for(month: str, due_day: int) -> date:
    """Dia de vencimento ajustado ao último dia do mês (ex.: dia 31 em abril → 30)."""
    year, mon = int(month[:4]), int(month[5:7])
    last_day = calendar.monthrange(year, mon)[1]
    return date(year, mon, min(due_day, last_day))


def bill_applies_to(bill: Bill, month: str) -> bool:
    if not bill.active or bill.start_month > month:
        return False
    if bill.recurrence == "monthly":
        return True
    if bill.recurrence == "yearly":
        return int(month[5:7]) == bill.due_month
    return bill.start_month == month  # once


def ensure_occurrences(db: Session, user_id: int, month: str) -> None:
    """Materializa (idempotente) as ocorrências do mês para as contas ativas do usuário."""
    bills = db.scalars(select(Bill).where(Bill.user_id == user_id)).all()
    applicable = [bill for bill in bills if bill_applies_to(bill, month)]
    if not applicable:
        return

    existing = set(
        db.scalars(
            select(BillOccurrence.bill_id).where(
                BillOccurrence.bill_id.in_([bill.id for bill in applicable]),
                BillOccurrence.reference_month == month,
            )
        )
    )
    created = False
    for bill in applicable:
        if bill.id in existing:
            continue
        db.add(
            BillOccurrence(
                bill_id=bill.id,
                reference_month=month,
                due_date=due_date_for(month, bill.due_day),
                amount_cents=bill.expected_amount_cents,
            )
        )
        created = True
    if created:
        db.commit()
