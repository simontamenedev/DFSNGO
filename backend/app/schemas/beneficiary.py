# app/schemas/beneficiary.py
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, computed_field, field_validator

from app.models.enums import ApprovalStatus, PaymentMethod
from app.schemas.common import ORM, MoneyTotal

Sex = Literal["male", "female"]


def age_on(dob: date | None, today: date | None = None) -> int | None:
    if dob is None:
        return None
    today = today or date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


class BeneficiaryBase(BaseModel):
    external_ref: str = Field(min_length=1, max_length=60)
    full_name: str = Field(min_length=1, max_length=200)
    sex: Sex | None = None
    date_of_birth: date | None = None
    national_id: str | None = Field(None, max_length=60)
    phone: str | None = Field(None, max_length=30)
    region: str | None = Field(None, max_length=120)
    household_size: int | None = Field(None, ge=1)
    bank_account: str | None = Field(None, max_length=60)
    mobile_money_number: str | None = Field(None, max_length=30)
    sex: str | None = Field(None, max_length=20)     # add
    date_of_birth: date | None = None   

    @field_validator("date_of_birth")
    @classmethod
    def _not_in_future(cls, v: date | None) -> date | None:
        if v is not None and v > date.today():
            raise ValueError("Date of birth cannot be in the future")
        return v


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
    sex: Sex | None = None
    date_of_birth: date | None = None
    phone: str | None = None
    region: str | None = None
    household_size: int | None = None
    disbursement_count: int = 0
    created_at: datetime
    sex: str | None = None                           # add
    date_of_birth: date | None = None   

    @computed_field  # calculated on every response, so it never goes stale
    @property
    def age(self) -> int | None:
        return age_on(self.date_of_birth)


class BeneficiaryDisbursementItem(ORM):
    id: uuid.UUID
    program_id: uuid.UUID
    program_name: str = ""
    amount: Decimal
    currency: str
    method: PaymentMethod | None = None   # the form allows "Unspecified", so this can be empty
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