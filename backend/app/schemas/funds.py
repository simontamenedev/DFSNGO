"""app/schemas/fund.py"""
import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.models.enums import FundType
from app.schemas.common import ORM, MoneyTotal


class FundBase(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    code: str = Field(min_length=2, max_length=30)
    fund_type: FundType = FundType.UNRESTRICTED
    currency: str = Field(min_length=3, max_length=3)
    description: str | None = None

    @field_validator("currency")
    @classmethod
    def _upper_currency(cls, v: str) -> str:
        return v.upper()


class FundCreate(FundBase):
    tenant_id: uuid.UUID | None = None


class FundUpdate(FundBase):
    pass


class FundOut(ORM):
    """List shape. Also serves the dropdown lookup (id, tenant_id, name)."""
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    name: str
    code: str
    fund_type: FundType
    currency: str
    description: str | None = None
    contribution_count: int = 0
    created_at: datetime


class FundContributionItem(ORM):
    id: uuid.UUID
    donor_id: uuid.UUID
    donor_name: str = ""
    amount: Decimal
    currency: str
    received_on: date
    reference: str | None = None


class FundDetail(FundOut):
    updated_at: datetime | None = None
    allocation_count: int = 0
    totals: list[MoneyTotal] = []
    contributions: list[FundContributionItem] = []