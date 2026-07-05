from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.deps import CurrentUser, DbSession
from app.models.finance import Bill, Budget, Category, Transaction
from app.schemas.finance import CategoryCreate, CategoryOut, CategoryUpdate
from app.services.crud import get_owned

router = APIRouter(prefix="/categories", tags=["categories"])


def _name_conflict(
    db: DbSession, user_id: int, name: str, category_type: str, exclude_id: int | None = None
) -> bool:
    query = select(Category.id).where(
        Category.user_id == user_id,
        Category.name == name,
        Category.type == category_type,
    )
    if exclude_id is not None:
        query = query.where(Category.id != exclude_id)
    return db.scalar(query.limit(1)) is not None


@router.get("", response_model=list[CategoryOut])
def list_categories(current_user: CurrentUser, db: DbSession) -> list[Category]:
    return db.scalars(
        select(Category)
        .where(Category.user_id == current_user.id)
        .order_by(Category.type, Category.name)
    ).all()


@router.post("", response_model=CategoryOut, status_code=201)
def create_category(
    payload: CategoryCreate, current_user: CurrentUser, db: DbSession
) -> Category:
    name = payload.name.strip()
    if _name_conflict(db, current_user.id, name, payload.type):
        raise HTTPException(status_code=409, detail="category_exists")
    category = Category(
        user_id=current_user.id, name=name, type=payload.type, color=payload.color
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.patch("/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: int, payload: CategoryUpdate, current_user: CurrentUser, db: DbSession
) -> Category:
    category = get_owned(db, Category, current_user.id, category_id)
    data = payload.model_dump(exclude_unset=True)
    if "name" in data:
        data["name"] = data["name"].strip()
        if _name_conflict(db, current_user.id, data["name"], category.type, category.id):
            raise HTTPException(status_code=409, detail="category_exists")
    for field, value in data.items():
        setattr(category, field, value)
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=204)
def delete_category(category_id: int, current_user: CurrentUser, db: DbSession) -> None:
    category = get_owned(db, Category, current_user.id, category_id)
    in_use = (
        db.scalar(select(Transaction.id).where(Transaction.category_id == category.id).limit(1))
        or db.scalar(select(Bill.id).where(Bill.category_id == category.id).limit(1))
        or db.scalar(select(Budget.id).where(Budget.category_id == category.id).limit(1))
    )
    if in_use:
        raise HTTPException(status_code=409, detail="category_in_use")
    db.delete(category)
    db.commit()
