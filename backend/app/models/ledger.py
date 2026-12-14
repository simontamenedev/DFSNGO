import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import enum_column
from app.models.enums import LedgerEntryType
from app.models.tenant_base import TenantEntity


class LedgerEntry(TenantEntity):
    """Append-only record of every money movement. Never update or soft-delete;
    correct mistakes with a REVERSAL entry pointing at the original."""

    __tablename__ = "ledger_entries"

    entry_type: Mapped[LedgerEntryType] = mapped_column(
        enum_column(LedgerEntryType), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)

    fund_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("funds.id"), index=True)
    program_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("programs.id"), index=True)
    contribution_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("contributions.id"))
    allocation_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("allocations.id"))
    disbursement_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("disbursements.id"))
    reverses_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("ledger_entries.id"))

    __table_args__ = (Index("ix_ledger_tenant_created", "tenant_id", "created_at"),)
