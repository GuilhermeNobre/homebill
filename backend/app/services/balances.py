from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.finance import Transaction


def account_balance_deltas(db: Session, user_id: int) -> dict[int, int]:
    """Variação de saldo por conta a partir dos lançamentos.

    Receita soma na conta; despesa subtrai; transferência subtrai da origem
    e soma na conta de destino.
    """
    effect = case(
        (Transaction.type == "income", Transaction.amount_cents),
        else_=-Transaction.amount_cents,
    )
    outgoing = db.execute(
        select(Transaction.account_id, func.coalesce(func.sum(effect), 0))
        .where(Transaction.user_id == user_id)
        .group_by(Transaction.account_id)
    ).all()

    received = func.coalesce(func.sum(Transaction.amount_cents), 0)
    incoming = db.execute(
        select(Transaction.transfer_account_id, received)
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "transfer",
            Transaction.transfer_account_id.is_not(None),
        )
        .group_by(Transaction.transfer_account_id)
    ).all()

    deltas: dict[int, int] = {}
    for account_id, total in outgoing:
        deltas[account_id] = deltas.get(account_id, 0) + int(total)
    for account_id, total in incoming:
        deltas[account_id] = deltas.get(account_id, 0) + int(total)
    return deltas
