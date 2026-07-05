import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AccountType = Literal["checking", "savings", "cash", "investment", "other"]
CategoryType = Literal["income", "expense"]
TransactionType = Literal["income", "expense", "transfer"]

COLOR_PATTERN = r"^#[0-9a-fA-F]{6}$"


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    type: AccountType = "checking"
    initial_balance_cents: int = 0
    color: str | None = Field(default=None, pattern=COLOR_PATTERN)


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    type: AccountType | None = None
    initial_balance_cents: int | None = None
    color: str | None = Field(default=None, pattern=COLOR_PATTERN)
    archived: bool | None = None


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    type: str
    initial_balance_cents: int
    color: str | None
    archived: bool
    balance_cents: int = 0


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    type: CategoryType
    color: str | None = Field(default=None, pattern=COLOR_PATTERN)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, pattern=COLOR_PATTERN)
    archived: bool | None = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    type: str
    color: str | None
    archived: bool


class TransactionCreate(BaseModel):
    account_id: int
    category_id: int | None = None
    type: TransactionType
    amount_cents: int = Field(gt=0)
    date: dt.date
    description: str = Field(min_length=1, max_length=200)
    notes: str | None = None
    transfer_account_id: int | None = None


class TransactionUpdate(BaseModel):
    account_id: int | None = None
    category_id: int | None = None
    type: TransactionType | None = None
    amount_cents: int | None = Field(default=None, gt=0)
    date: dt.date | None = None
    description: str | None = Field(default=None, min_length=1, max_length=200)
    notes: str | None = None
    transfer_account_id: int | None = None


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_id: int
    category_id: int | None
    type: str
    amount_cents: int
    date: dt.date
    description: str
    notes: str | None
    transfer_account_id: int | None


class TransactionPage(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int
