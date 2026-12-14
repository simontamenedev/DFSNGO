import uuid
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import enum_column
from app.models.enums import ApprovalStatus
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.fund import Fund
    from app.models.program import Program


class Allocation(TenantEntity):
    """Budget moved from a fund to a program."""

    __tablename__ = "allocations"

    fund_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("funds.id"), index=True)
    program_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("programs.id"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    approval_status: Mapped[ApprovalStatus] = mapped_column(
        enum_column(ApprovalStatus), default=ApprovalStatus.DRAFT, nullable=False
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    fund: Mapped["Fund"] = relationship(back_populates="allocations")
    program: Mapped["Program"] = relationship(back_populates="allocations")

    __table_args__ = (CheckConstraint("amount > 0", name="ck_allocations_amount_pos"),)
