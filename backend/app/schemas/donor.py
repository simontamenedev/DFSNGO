import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import ORM, MoneyTotal


class DonorBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    donor_type: Literal["individual", "org", "gov"] | None = None
    email: str | None = Field(None, max_length=255)
    phone: str | None = Field(None, max_length=30)
    notes: str | None = None


class DonorCreate(DonorBase):
    tenant_id: uuid.UUID | None = None  # platform staff only; ignored for tenant users


class DonorUpdate(DonorBase):
    pass


class DonorOut(ORM):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    name: str
    donor_type: str | None = None
    email: str | None = None
    phone: str | None = None
    notes: str | None = None
    contribution_count: int = 0
    created_at: datetime


class DonorContributionItem(ORM):
    id: uuid.UUID
    fund_id: uuid.UUID
    fund_name: str = ""
    amount: Decimal
    currency: str
    received_on: date
    reference: str | None = None


class DonorDetail(DonorOut):
    updated_at: datetime | None = None
    totals: list[MoneyTotal] = []                       # per currency
    contributions: list[DonorContributionItem] = []     # newest first, capped by ?nested_limit