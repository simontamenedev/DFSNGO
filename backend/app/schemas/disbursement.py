import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.models.enums import ApprovalStatus, PaymentMethod
from app.schemas.common import ORM, Currency, LedgerItem, Money


class DisbursementBase(BaseModel):
    program_id: uuid.UUID
    beneficiary_id: uuid.UUID
    amount: Money
    currency: Currency
    method: PaymentMethod
    scheduled_for: date | None = None
    payment_reference: str | None = Field(None, max_length=100)


class DisbursementCreate(DisbursementBase):
    tenant_id: uuid.UUID | None = None


class DisbursementUpdate(DisbursementBase):
    pass


class DisbursementOut(ORM):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    program_id: uuid.UUID
    program_name: str = ""
    program_code: str = ""
    beneficiary_id: uuid.UUID
    beneficiary_name: str = ""
    beneficiary_ref: str = ""
    amount: Decimal
    currency: str
    method: PaymentMethod
    approval_status: ApprovalStatus
    scheduled_for: date | None = None
    disbursed_at: datetime | None = None
    approved_at: datetime | None = None
    payment_reference: str | None = None
    failure_reason: str | None = None
    created_at: datetime


class DisbursementDetail(DisbursementOut):
    updated_at: datetime | None = None
    approved_by: uuid.UUID | None = None
    approved_by_name: str | None = None
    beneficiary_phone: str | None = None
    ledger_entries: list[LedgerItem] = []