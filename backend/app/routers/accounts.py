from fastapi import APIRouter, HTTPException
from sqlalchemy import or_, select

from app.deps import CurrentUser, DbSession
from app.models.finance import Account, Transaction
from app.schemas.finance import AccountCreate, AccountOut, AccountUpdate
from app.services.balances import account_balance_deltas
from app.services.crud import get_owned

router = APIRouter(prefix="/accounts", tags=["accounts"])


def _to_out(account: Account, deltas: dict[int, int]) -> AccountOut:
    out = AccountOut.model_validate(account)
    out.balance_cents = account.initial_balance_cents + deltas.get(account.id, 0)
    return out


@router.get("", response_model=list[AccountOut])
def list_accounts(
    current_user: CurrentUser, db: DbSession, include_archived: bool = False
) -> list[AccountOut]:
    query = select(Account).where(Account.user_id == current_user.id).order_by(Account.name)
    if not include_archived:
        query = query.where(Account.archived.is_(False))
    accounts = db.scalars(query).all()
    deltas = account_balance_deltas(db, current_user.id)
    return [_to_out(account, deltas) for account in accounts]


@router.post("", response_model=AccountOut, status_code=201)
def create_account(
    payload: AccountCreate, current_user: CurrentUser, db: DbSession
) -> AccountOut:
    account = Account(user_id=current_user.id, **payload.model_dump())
    db.add(account)
    db.commit()
    db.refresh(account)
    return _to_out(account, {})


@router.patch("/{account_id}", response_model=AccountOut)
def update_account(
    account_id: int, payload: AccountUpdate, current_user: CurrentUser, db: DbSession
) -> AccountOut:
    account = get_owned(db, Account, current_user.id, account_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(account, field, value)
    db.commit()
    db.refresh(account)
    return _to_out(account, account_balance_deltas(db, current_user.id))


@router.delete("/{account_id}", status_code=204)
def delete_account(account_id: int, current_user: CurrentUser, db: DbSession) -> None:
    account = get_owned(db, Account, current_user.id, account_id)
    has_transactions = db.scalar(
        select(Transaction.id)
        .where(
            or_(
                Transaction.account_id == account.id,
                Transaction.transfer_account_id == account.id,
            )
        )
        .limit(1)
    )
    if has_transactions:
        raise HTTPException(status_code=409, detail="account_has_transactions")
    db.delete(account)
    db.commit()
