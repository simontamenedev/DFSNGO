import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.models.enums import LedgerEntryType

Money = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]
Currency = Annotated[str, StringConstraints(to_upper=True, min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class HistoryItem(BaseModel):
    id: uuid.UUID
    action: str
    user_name: str | None = None
    created_at: datetime
    old_values: dict[str, Any] | None = None
    new_values: dict[str, Any] | None = None


class MoneyTotal(BaseModel):
    currency: str | None = None          # None for allocations (they have no currency column)
    approval_status: str | None = None   # None when not grouped by status
    count: int
    total: Decimal


class LedgerItem(ORM):
    id: uuid.UUID
    entry_type: LedgerEntryType
    amount: Decimal
    currency: str
    reverses_id: uuid.UUID | None = None
    created_at: datetime