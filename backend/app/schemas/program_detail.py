# Only needed if app/schemas/program_detail.py doesn't exist yet. If you already have it, keep yours.
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.schemas.program import ProgramOut


class ProgramAllocationItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    fund_name: str | None = None
    amount: Decimal | None = None
    currency: str | None = None
    status: str | None = None
    created_at: datetime | None = None


class ProgramDisbursementItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    beneficiary_name: str | None = None
    amount: Decimal | None = None
    currency: str | None = None
    status: str | None = None
    created_at: datetime | None = None


class ProgramDetail(ProgramOut):
    created_at: datetime | None = None
    updated_at: datetime | None = None
    allocation_count: int = 0
    disbursement_count: int = 0
    allocated: Any = None   # shape returned by money_totals()
    disbursed: Any = None
    allocations: list[ProgramAllocationItem] = []
    disbursements: list[ProgramDisbursementItem] = []