import uuid
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import active_unique_index
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.allocation import Allocation
    from app.models.disbursement import Disbursement
    from app.models.region import Region


class Program(TenantEntity):
    """A program / project that spends fund money on beneficiaries."""

    __tablename__ = "programs"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(30), nullable=False)
    region_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("regions.id"), index=True)
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    description: Mapped[str | None] = mapped_column(Text)

    region: Mapped["Region | None"] = relationship()
    allocations: Mapped[list["Allocation"]] = relationship(back_populates="program")
    disbursements: Mapped[list["Disbursement"]] = relationship(back_populates="program")

    __table_args__ = (
        active_unique_index("uq_programs_tenant_code", "tenant_id", "code"),
        CheckConstraint(
            "end_date IS NULL OR start_date IS NULL OR end_date >= start_date",
            name="ck_programs_dates",
        ),
    )