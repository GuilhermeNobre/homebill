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


BillRecurrence = Literal["monthly", "yearly", "once"]
MONTH_PATTERN = r"^\d{4}-\d{2}$"


class BillCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category_id: int | None = None
    expected_amount_cents: int = Field(gt=0)
    due_day: int = Field(ge=1, le=31)
    recurrence: BillRecurrence = "monthly"
    due_month: int | None = Field(default=None, ge=1, le=12)
    start_month: str = Field(pattern=MONTH_PATTERN)
    notes: str | None = None


class BillUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category_id: int | None = None
    expected_amount_cents: int | None = Field(default=None, gt=0)
    due_day: int | None = Field(default=None, ge=1, le=31)
    recurrence: BillRecurrence | None = None
    due_month: int | None = Field(default=None, ge=1, le=12)
    start_month: str | None = Field(default=None, pattern=MONTH_PATTERN)
    active: bool | None = None
    notes: str | None = None


class BillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category_id: int | None
    expected_amount_cents: int
    due_day: int
    recurrence: str
    due_month: int | None
    start_month: str
    active: bool
    notes: str | None


class OccurrenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_id: int
    bill_name: str = ""
    category_id: int | None = None
    reference_month: str
    due_date: dt.date
    amount_cents: int
    status: str
    transaction_id: int | None


class OccurrenceUpdate(BaseModel):
    amount_cents: int | None = Field(default=None, gt=0)
    due_date: dt.date | None = None


class OccurrencePay(BaseModel):
    account_id: int
    amount_cents: int | None = Field(default=None, gt=0)
    date: dt.date | None = None


class BudgetUpsert(BaseModel):
    category_id: int
    monthly_limit_cents: int = Field(gt=0)


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category_id: int
    monthly_limit_cents: int
    spent_cents: int = 0
