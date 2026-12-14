import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.models.enums import LedgerEntryType
from app.schemas.common import ORM, LedgerItem


class LedgerOut(ORM):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    entry_type: LedgerEntryType
    amount: Decimal
    currency: str
    fund_id: uuid.UUID | None = None
    fund_name: str | None = None
    program_id: uuid.UUID | None = None
    program_name: str | None = None
    program_code: str | None = None
    contribution_id: uuid.UUID | None = None
    allocation_id: uuid.UUID | None = None
    disbursement_id: uuid.UUID | None = None
    reverses_id: uuid.UUID | None = None
    created_at: datetime


class LedgerDetail(LedgerOut):
    reverses: LedgerItem | None = None
    reversed_by: list[LedgerItem] = []


class LedgerSummaryRow(BaseModel):
    entry_type: LedgerEntryType
    currency: str
    count: int
    total: Decimal