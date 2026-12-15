
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import enum_column
from app.models.enums import ApprovalStatus, PaymentMethod
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.beneficiary import Beneficiary
    from app.models.program import Program
    from app.models.branch import Branch


class Disbursement(TenantEntity):
    """Payout from a program to a beneficiary (approval workflow)."""

    __tablename__ = "disbursements"

    program_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("programs.id"), index=True
    )
    beneficiary_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("beneficiaries.id"), index=True
    )

    # Optional branch responsible for this disbursement
    branch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("branches.id"), index=True, nullable=True
    )

    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    method: Mapped[PaymentMethod] = mapped_column(
        enum_column(PaymentMethod), nullable=False
    )
    approval_status: Mapped[ApprovalStatus] = mapped_column(
        enum_column(ApprovalStatus),
        default=ApprovalStatus.PENDING,
        nullable=False,
    )
    scheduled_for: Mapped[date | None] = mapped_column(Date)
    disbursed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id")
    )
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    payment_reference: Mapped[str | None] = mapped_column(String(100))
    failure_reason: Mapped[str | None] = mapped_column(Text)

    program: Mapped["Program"] = relationship(
        back_populates="disbursements"
    )
    beneficiary: Mapped["Beneficiary"] = relationship(
        back_populates="disbursements"
    )
    branch: Mapped["Branch | None"] = relationship()

    __table_args__ = (
        CheckConstraint(
            "amount > 0",
            name="ck_disbursements_amount_pos",
        ),
        Index(
            "ix_disbursements_tenant_status",
            "tenant_id",
            "approval_status",
        ),
    )
