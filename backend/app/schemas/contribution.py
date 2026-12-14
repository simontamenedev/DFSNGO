import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.schemas.common import ORM, Currency, LedgerItem, Money


class ContributionBase(BaseModel):
    donor_id: uuid.UUID
    fund_id: uuid.UUID
    amount: Money
    currency: Currency
    received_on: date
    reference: str | None = Field(None, max_length=100)


class ContributionCreate(ContributionBase):
    tenant_id: uuid.UUID | None = None


class ContributionUpdate(ContributionBase):
    pass


class ContributionOut(ORM):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    donor_id: uuid.UUID
    donor_name: str = ""
    fund_id: uuid.UUID
    fund_name: str = ""
    amount: Decimal
    currency: str
    received_on: date
    reference: str | None = None
    created_at: datetime


class ContributionDetail(ContributionOut):
    updated_at: datetime | None = None
    ledger_entries: list[LedgerItem] = []