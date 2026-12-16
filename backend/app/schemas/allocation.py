import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel

from app.models.enums import ApprovalStatus
from app.schemas.common import ORM, LedgerItem, Money


class AllocationBase(BaseModel):
    fund_id: uuid.UUID
    program_id: uuid.UUID
    amount: Money


class AllocationCreate(AllocationBase):
    tenant_id: uuid.UUID | None = None


class AllocationUpdate(AllocationBase):
    pass


class AllocationOut(ORM):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    fund_id: uuid.UUID
    fund_name: str = ""
    program_id: uuid.UUID
    program_name: str = ""
    program_code: str = ""
    amount: Decimal
    approval_status: ApprovalStatus
    approved_by: uuid.UUID | None = None
    approved_at: datetime | None = None
    created_at: datetime


class AllocationDetail(AllocationOut):
    updated_at: datetime | None = None
    approved_by_name: str | None = None
    ledger_entries: list[LedgerItem] = []

class AllocationAction(BaseModel):
    action: Literal["approve", "reject"]