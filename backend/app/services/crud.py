from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.database import Base


def get_owned[ModelT: Base](db: Session, model: type[ModelT], user_id: int, obj_id: int) -> ModelT:
    """Busca um registro garantindo que pertence ao usuário (404 caso contrário)."""
    obj = db.get(model, obj_id)
    if obj is None or obj.user_id != user_id:
        raise HTTPException(status_code=404, detail="not_found")
    return obj
