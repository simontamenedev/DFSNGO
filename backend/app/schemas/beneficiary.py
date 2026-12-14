import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.models.enums import ApprovalStatus, PaymentMethod
from app.schemas.common import ORM, MoneyTotal


class BeneficiaryBase(BaseModel):
    external_ref: str = Field(min_length=1, max_length=60)
    full_name: str = Field(min_length=1, max_length=200)
    national_id: str | None = Field(None, max_length=60)
    phone: str | None = Field(None, max_length=30)
    region: str | None = Field(None, max_length=120)
    household_size: int | None = Field(None, ge=1)
    bank_account: str | None = Field(None, max_length=60)
    mobile_money_number: str | None = Field(None, max_length=30)


class BeneficiaryCreate(BeneficiaryBase):
    tenant_id: uuid.UUID | None = None


class BeneficiaryUpdate(BeneficiaryBase):
    pass


class BeneficiaryOut(ORM):
    """List shape: deliberately leaves out national_id and payment details."""
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    external_ref: str
    full_name: str
    phone: str | None = None
    region: str | None = None
    household_size: int | None = None
    disbursement_count: int = 0
    created_at: datetime


class BeneficiaryDisbursementItem(ORM):
    id: uuid.UUID
    program_id: uuid.UUID
    program_name: str = ""
    amount: Decimal
    currency: str
    method: PaymentMethod
    approval_status: ApprovalStatus
    scheduled_for: date | None = None
    disbursed_at: datetime | None = None


class BeneficiaryDetail(BeneficiaryOut):
    updated_at: datetime | None = None
    national_id: str | None = None
    bank_account: str | None = None
    mobile_money_number: str | None = None
    totals: list[MoneyTotal] = []                        # by currency + approval status
    disbursements: list[BeneficiaryDisbursementItem] = []