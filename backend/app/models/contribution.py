import uuid
from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.donor import Donor
    from app.models.fund import Fund


class Contribution(TenantEntity):
    """Money received from a donor into a fund."""

    __tablename__ = "contributions"

    donor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("donors.id"), index=True)
    fund_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("funds.id"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    received_on: Mapped[date] = mapped_column(Date, nullable=False)
    reference: Mapped[str | None] = mapped_column(String(100))

    donor: Mapped["Donor"] = relationship(back_populates="contributions")
    fund: Mapped["Fund"] = relationship(back_populates="contributions")

    __table_args__ = (CheckConstraint("amount > 0", name="ck_contributions_amount_pos"),)
